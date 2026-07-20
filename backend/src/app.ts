import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { SupabaseClient } from '@supabase/supabase-js';
import { requireUser } from './lib/auth.js';
import { MODELS, openai, parseWithSchema } from './lib/openai.js';
import { ParseResultSchema, PlanResultSchema, ReplanResultSchema } from './lib/schemas.js';
import { buildParseSystem, buildPlanSystem, buildReplanSystem } from './lib/prompts.js';
import { validatePlan } from './lib/planner.js';
import { getForecast, weatherLine } from './lib/weather.js';

type Vars = {
  userId: string;
  supa: SupabaseClient;
};

export const app = new Hono<{ Variables: Vars }>();

app.use('*', cors({ origin: (o) => o ?? '*', allowHeaders: ['Authorization', 'Content-Type'] }));

app.get('/api/health', (c) => c.json({ ok: true }));

app.get('/api/me', requireUser, (c) => c.json({ userId: c.get('userId') }));

app.post('/api/transcribe', requireUser, async (c) => {
  const form = await c.req.formData();
  const file = form.get('audio');
  if (!(file instanceof File)) return c.json({ error: 'audio file required' }, 400);
  const r = await openai.audio.transcriptions.create({ file, model: MODELS.transcribe, language: 'uk' });
  return c.json({ text: r.text });
});

app.post('/api/parse', requireUser, async (c) => {
  const { text, source, insert } = await c.req.json<{ text: string; source: string; insert: boolean }>();
  if (!text?.trim()) return c.json({ dump_id: null, result: { tasks: [], message: 'Не почув задач — спробуй ще раз 🙂' }, inserted: [] });
  const supa = c.get('supa');
  const userId = c.get('userId');

  const [{ data: profile }, { data: existing }] = await Promise.all([
    supa.from('profiles').select('*').eq('user_id', userId).single(),
    supa.from('tasks').select('id,title').in('status', ['inbox', 'today']).limit(50),
  ]);

  const { data: dump } = await supa.from('dumps')
    .insert({ user_id: userId, raw_text: text, source })
    .select().single();

  const system = buildParseSystem(profile, existing ?? [], new Date().toISOString());
  const result = await parseWithSchema(MODELS.parse, system, text, ParseResultSchema, 'parse_result');

  await supa.from('dumps').update({ status: 'parsed' }).eq('id', dump!.id);

  let inserted: unknown[] = [];
  if (insert && result.tasks.length) {
    const rows = result.tasks.filter((t) => !t.duplicate_of).map((t) => ({
      user_id: userId, dump_id: dump!.id, title: t.title, type: t.type,
      priority: t.priority, estimate_min: t.estimate_min, deadline: t.deadline,
      tags: t.tags, is_outdoor: t.is_outdoor, is_important: t.is_important,
      bring_items: t.bring_items,
      status: t.today ? 'today' : 'inbox',
      scheduled_date: t.today ? new Date().toISOString().slice(0, 10) : null,
    }));
    const { data } = await supa.from('tasks').insert(rows).select();
    inserted = data ?? [];
  }
  return c.json({ dump_id: dump!.id, result, inserted });
});

app.post('/api/plan', requireUser, async (c) => {
  const { date } = await c.req.json<{ date: string }>();
  const supa = c.get('supa');
  const userId = c.get('userId');

  const [{ data: profile }, { data: tasks }] = await Promise.all([
    supa.from('profiles').select('*').eq('user_id', userId).single(),
    supa.from('tasks').select('*')
      .eq('status', 'today').eq('scheduled_date', date),
  ]);
  if (!tasks?.length) return c.json({ error: 'Немає задач на цей день — додай через дамп або Inbox' }, 400);

  const taskList = tasks.map((t) =>
    `- id=${t.id} | ${t.title} | type=${t.type} | P${t.priority} | ${t.estimate_min} хв` +
    (t.deadline ? ` | час/дедлайн: ${t.deadline}` : '') +
    (t.is_important ? ' | ВАЖЛИВА' : '') + (t.is_outdoor ? ' | просто неба' : '')).join('\n');

  const forecast = await getForecast(profile.city);
  const system = buildPlanSystem(profile, date, weatherLine(forecast));
  const result = await parseWithSchema(MODELS.plan, system, `Задачі:\n${taskList}`, PlanResultSchema, 'plan_result');

  const v = validatePlan(result);
  if (!v.ok) {
    const retry = await parseWithSchema(MODELS.plan, system + `\nПопередня спроба мала помилку: ${v.problem}. Виправ.`,
      `Задачі:\n${taskList}`, PlanResultSchema, 'plan_result');
    if (!validatePlan(retry).ok) return c.json({ error: 'Не вдалося скласти коректний план, спробуй ще раз' }, 502);
    Object.assign(result, retry);
  }

  const { data: prev } = await supa.from('plans').select('version').eq('date', date)
    .order('version', { ascending: false }).limit(1);
  const version = (prev?.[0]?.version ?? 0) + 1;
  const { data: plan } = await supa.from('plans')
    .insert({ user_id: userId, date, version, slots: result.slots, overflow: result.overflow, explanation: result.explanation, weather_snapshot: forecast })
    .select().single();
  return c.json(plan);
});

app.post('/api/replan', requireUser, async (c) => {
  const { date, constraint } = await c.req.json<{ date: string; constraint: string }>();
  const supa = c.get('supa');
  const userId = c.get('userId');
  const [{ data: profile }, { data: tasks }, { data: plans }] = await Promise.all([
    supa.from('profiles').select('*').eq('user_id', userId).single(),
    supa.from('tasks').select('*').eq('scheduled_date', date),
    supa.from('plans').select('*').eq('date', date).order('version', { ascending: false }).limit(1),
  ]);
  const current = plans?.[0];
  if (!current) return c.json({ error: 'Спершу склади план' }, 400);

  const forecast = await getForecast(profile.city);
  const taskList = tasks!.map((t) =>
    `- id=${t.id} | ${t.title} | type=${t.type} | P${t.priority} | ${t.estimate_min} хв | status=${t.status}` +
    (t.deadline ? ` | час: ${t.deadline}` : '')).join('\n');
  const user = `Поточний план:\n${JSON.stringify(current.slots)}\n\nЗадачі:\n${taskList}\n\nНове обмеження: ${constraint}`;

  const result = await parseWithSchema(MODELS.replan,
    buildReplanSystem(profile, date, weatherLine(forecast)), user, ReplanResultSchema, 'replan_result');
  const v = validatePlan(result);
  if (!v.ok) return c.json({ error: 'Не вдалось перепланувати, спробуй переформулювати' }, 502);

  const { data: plan } = await supa.from('plans').insert({
    user_id: userId, date, version: current.version + 1,
    slots: result.slots, overflow: result.overflow, explanation: result.explanation,
    weather_snapshot: forecast,
  }).select().single();
  return c.json({ ...plan, changes: result.changes });
});
