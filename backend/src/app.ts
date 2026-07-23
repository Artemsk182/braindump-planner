import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { SupabaseClient } from '@supabase/supabase-js';
import { requireUser } from './lib/auth.js';
import { MODELS, openai, parseWithSchema } from './lib/openai.js';
import { ParseResultSchema, PlanResultSchema, ReplanResultSchema, GroceryResultSchema, IntentSchema, AssistIntentSchema } from './lib/schemas.js';
import { buildParseSystem, buildPlanSystem, buildReplanSystem, buildGrocerySystem, buildAskSystem, buildIntentSystem, buildAssistIntentSystem } from './lib/prompts.js';
import { validatePlan } from './lib/planner.js';
import { getForecast, weatherLine } from './lib/weather.js';
import { buildTravelMatrix } from './lib/routes.js';
import { adminClient } from './lib/supabase.js';
import { sendTelegram } from './lib/telegram.js';
import { runCron } from './lib/cron.js';

type Vars = {
  userId: string;
  supa: SupabaseClient;
};

export const app = new Hono<{ Variables: Vars }>();

// MVP свідомо працює в часовій зоні Києва (місто профілю): Vercel живе в UTC,
// тому «зараз» для промптів і дат треба брати локальним київським часом.
const kyivNow = (): string =>
  new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Kyiv' }).replace(' ', 'T');
const kyivToday = (): string => kyivNow().slice(0, 10);
const kyivShift = (days: number): string =>
  new Date(new Date(kyivNow()).getTime() + days * 86400000).toISOString().slice(0, 10);

// Модель інколи повертає deadline: "" замість null — Postgres timestamptz це відкидає.
const normalizeParsed = <T extends { tasks: { deadline: string | null }[] }>(r: T): T => ({
  ...r,
  tasks: r.tasks.map((t) => ({ ...t, deadline: t.deadline ? t.deadline : null })),
});

// Підтягує нотатки задач дня і формує блок для user-повідомлення промпту плану/реплану.
const buildNotesBlock = async (supa: SupabaseClient, tasks: { id: string; title: string }[]): Promise<string> => {
  if (!tasks.length) return '';
  const taskIds = tasks.map((t) => t.id);
  const { data: notes } = await supa.from('task_notes').select('task_id,text').in('task_id', taskIds);
  if (!notes?.length) return '';
  const titleById = new Map(tasks.map((t) => [t.id, t.title]));
  const lines = notes
    .filter((n) => titleById.has(n.task_id))
    .map((n) => `- ${titleById.get(n.task_id)}: ${n.text}`);
  if (!lines.length) return '';
  return `\n\nНотатки користувача по задачах:\n${lines.join('\n')}`;
};

// Реальний час у дорозі для задач дня: локації задач + «Дім» (якщо є) як стартова точка,
// попарна матриця через buildTravelMatrix (OSRM з фолбеком). mode залежить від наявності авто.
const buildTravelBlock = async (
  supa: SupabaseClient,
  userId: string,
  tasks: { location_id: string | null }[],
  hasCar: boolean,
): Promise<string> => {
  const taskLocIds = [...new Set(tasks.map((t) => t.location_id).filter((x): x is string => !!x))];
  const [{ data: taskLocs }, { data: homeLocs }] = await Promise.all([
    taskLocIds.length
      ? supa.from('locations').select('id,name,lat,lng').eq('user_id', userId).in('id', taskLocIds)
      : Promise.resolve({ data: [] as { id: string; name: string; lat: number; lng: number }[] }),
    supa.from('locations').select('id,name,lat,lng').eq('user_id', userId).eq('name', 'Дім').limit(1),
  ]);
  const home = homeLocs?.[0];
  const locs = [
    ...(home ? [home] : []),
    ...(taskLocs ?? []).filter((l) => l.id !== home?.id),
  ];
  if (locs.length < 2) return '';
  return buildTravelMatrix(locs.map((l) => ({ name: l.name, lat: l.lat, lng: l.lng })), hasCar ? 'driving' : 'foot');
};

// Спільна логіка /api/ask і телеграм-роуту question-інтенту.
// client може бути user-scoped (RLS фільтрує) або adminClient (RLS обходиться) —
// тому кожен запит до таблиці ЯВНО фільтрується по user_id, щоб adminClient лишався в межах юзера.
async function answerQuestion(supa: SupabaseClient, userId: string, question: string): Promise<string> {
  const nowIso = kyivNow();
  const today = kyivToday();
  const yesterday = kyivShift(-1);
  const tomorrow = kyivShift(1);

  const [{ data: profile }, { data: activeTasks }, { data: doneTasks }, { data: plans }] = await Promise.all([
    supa.from('profiles').select('*').eq('user_id', userId).single(),
    supa.from('tasks').select('*').eq('user_id', userId).in('status', ['inbox', 'today']),
    supa.from('tasks').select('*').eq('user_id', userId).eq('status', 'done').gte('scheduled_date', yesterday),
    supa.from('plans').select('*').eq('user_id', userId).in('date', [today, tomorrow]).order('version', { ascending: false }),
  ]);
  if (!profile) throw new Error('profile_not_found');

  const tasks = [...(activeTasks ?? []), ...(doneTasks ?? [])];

  // Для кожної дати лишаємо тільки найсвіжішу версію плану (список впорядкований version desc).
  const latestPlans = new Map<string, { date: string; version: number; slots: unknown }>();
  for (const p of plans ?? []) {
    if (!latestPlans.has(p.date)) latestPlans.set(p.date, p);
  }

  const taskList = tasks.map((t) =>
    `${t.id}|${t.title}|${t.type}|P${t.priority}|${t.estimate_min}хв|${t.deadline ?? '-'}|${t.status}|${t.scheduled_date ?? '-'}`,
  ).join('\n') || '(немає)';

  const planList = [...latestPlans.values()]
    .map((p) => `${p.date} v${p.version}: ${JSON.stringify(p.slots)}`)
    .join('\n') || '(немає)';

  const titleById = new Map(tasks.map((t) => [t.id, t.title]));
  const { data: notes } = tasks.length
    ? await supa.from('task_notes').select('task_id,text').eq('user_id', userId).in('task_id', tasks.map((t) => t.id))
    : { data: [] };
  const notesList = (notes ?? [])
    .filter((n) => titleById.has(n.task_id))
    .map((n) => `${titleById.get(n.task_id)}: ${n.text}`)
    .join('\n') || '(немає)';

  const forecast = await getForecast(profile.city);
  const system = buildAskSystem(profile, weatherLine(forecast));
  const user = `Сьогодні: ${today} (зараз ${nowIso.slice(11, 16)}, час київський). Завтра: ${tomorrow}. Дивись на дати scheduled_date/дедлайнів, щоб не плутати дні. Питання: ${question}\n\nЗадачі:\n${taskList}\n\nПлани:\n${planList}\n\nНотатки:\n${notesList}`;

  const completion = await openai.chat.completions.create({
    model: MODELS.ask,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
  });
  return completion.choices[0]?.message?.content ?? '';
}

app.use('*', cors({ origin: (o) => o ?? '*', allowHeaders: ['Authorization', 'Content-Type'] }));

app.get('/api/health', (c) => c.json({ ok: true }));

app.get('/internal/diag', async (c) => {
  if (!process.env.CRON_SECRET || c.req.header('x-cron-secret') !== process.env.CRON_SECRET) return c.json({ ok: false }, 401);
  const out: Record<string, string | number> = {};
  let t = Date.now();
  try {
    const r = await fetch('https://api.openai.com/v1/models', {
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      signal: AbortSignal.timeout(15000),
    });
    out.openai_fetch = `${r.status} in ${Date.now() - t}ms`;
  } catch (e) { out.openai_fetch = `ERR ${String(e).slice(0, 120)}`; }
  t = Date.now();
  try {
    const r = await openai.chat.completions.create(
      { model: 'gpt-4o-mini', messages: [{ role: 'user', content: 'ok' }], max_tokens: 3 },
      { timeout: 20000, maxRetries: 0 },
    );
    out.openai_sdk = `${r.choices[0].message.content} in ${Date.now() - t}ms`;
  } catch (e) { out.openai_sdk = `ERR ${String(e).slice(0, 160)}`; }
  t = Date.now();
  try {
    const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/profiles?select=user_id&limit=1`, {
      headers: { apikey: process.env.SUPABASE_ANON_KEY!, Authorization: `Bearer ${process.env.SUPABASE_ANON_KEY}` },
      signal: AbortSignal.timeout(15000),
    });
    out.supa_rest = `${r.status} in ${Date.now() - t}ms`;
  } catch (e) { out.supa_rest = `ERR ${String(e).slice(0, 120)}`; }
  t = Date.now();
  try {
    const r = await parseWithSchema(MODELS.parse, 'Розбий текст на задачі.', 'купити хліб', ParseResultSchema, 'parse_result');
    out.parse_schema = `${r.tasks.length} tasks in ${Date.now() - t}ms`;
  } catch (e) { out.parse_schema = `ERR ${String(e).slice(0, 160)}`; }
  return c.json(out);
});

app.get('/api/me', requireUser, (c) => c.json({ userId: c.get('userId') }));

app.get('/api/geocode', requireUser, async (c) => {
  const q = c.req.query('q') ?? '';
  if (q.trim().length < 3) return c.json({ error: 'query too short' }, 400);
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=3&q=${encodeURIComponent(q)}`;
    const r = await fetch(url, { headers: { 'User-Agent': 'BrainDumpPlanner/1.0' } });
    const data = await r.json() as { display_name: string; lat: string; lon: string }[];
    return c.json(data.map((d) => ({ display_name: d.display_name, lat: parseFloat(d.lat), lon: parseFloat(d.lon) })));
  } catch (e) {
    console.error('geocode: failed', e);
    return c.json({ error: 'Геокодинг недоступний, спробуй пізніше' }, 502);
  }
});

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

  const [{ data: profile }, { data: existing }, { data: locations }] = await Promise.all([
    supa.from('profiles').select('*').eq('user_id', userId).single(),
    supa.from('tasks').select('id,title').in('status', ['inbox', 'today']).limit(50),
    supa.from('locations').select('id,name'),
  ]);
  if (!profile) return c.json({ error: 'Профіль не знайдено — увійди ще раз або звернись до підтримки' }, 500);

  const { data: dump } = await supa.from('dumps')
    .insert({ user_id: userId, raw_text: text, source })
    .select().single();

  const locs = locations ?? [];
  const system = buildParseSystem(profile, existing ?? [], kyivNow(), locs.map((l) => ({ name: l.name })));
  const result = normalizeParsed(await parseWithSchema(MODELS.parse, system, text, ParseResultSchema, 'parse_result'));

  await supa.from('dumps').update({ status: 'parsed' }).eq('id', dump!.id);

  let inserted: unknown[] = [];
  if (insert && result.tasks.length) {
    const locByName = new Map(locs.map((l) => [l.name.toLowerCase(), l.id]));
    const rows = result.tasks.filter((t) => !t.duplicate_of).map((t) => ({
      user_id: userId, dump_id: dump!.id, title: t.title, type: t.type,
      priority: t.priority, estimate_min: t.estimate_min, deadline: t.deadline,
      tags: t.tags, is_outdoor: t.is_outdoor, is_important: t.is_important,
      bring_items: t.bring_items,
      status: t.today ? 'today' : 'inbox',
      scheduled_date: t.today ? kyivToday() : null,
      location_id: t.location_name ? (locByName.get(t.location_name.toLowerCase()) ?? null) : null,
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
  if (!profile) return c.json({ error: 'Профіль не знайдено — увійди ще раз або звернись до підтримки' }, 500);
  if (!tasks?.length) return c.json({ error: 'Немає задач на цей день — додай через дамп або Inbox' }, 400);

  const taskList = (tasks ?? []).map((t) =>
    `- id=${t.id} | ${t.title} | type=${t.type} | P${t.priority} | ${t.estimate_min} хв` +
    (t.deadline ? ` | час/дедлайн: ${t.deadline}` : '') +
    (t.is_important ? ' | ВАЖЛИВА' : '') + (t.is_outdoor ? ' | просто неба' : '')).join('\n');

  const notesBlock = await buildNotesBlock(supa, tasks ?? []);
  const travelBlock = await buildTravelBlock(supa, userId, tasks ?? [], profile.has_car);

  const forecast = await getForecast(profile.city, date);
  const system = buildPlanSystem(profile, date, weatherLine(forecast), travelBlock);
  const result = await parseWithSchema(MODELS.plan, system, `Задачі:\n${taskList}${notesBlock}`, PlanResultSchema, 'plan_result');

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

// Спільна логіка /api/replan і change-гілки /api/assist.
async function performReplan(
  supa: SupabaseClient, userId: string, date: string, constraint: string,
): Promise<{ status: 200 | 400 | 500 | 502; body: Record<string, unknown> }> {
  // Може викликатись і user-scoped клієнтом, і adminClient (Telegram) —
  // тому кожен запит ЯВНО скоупиться по user_id.
  const [{ data: profile }, { data: tasks }, { data: plans }] = await Promise.all([
    supa.from('profiles').select('*').eq('user_id', userId).single(),
    supa.from('tasks').select('*').eq('user_id', userId).eq('scheduled_date', date),
    supa.from('plans').select('*').eq('user_id', userId).eq('date', date).order('version', { ascending: false }).limit(1),
  ]);
  if (!profile) return { status: 500, body: { error: 'Профіль не знайдено — увійди ще раз або звернись до підтримки' } };
  const current = plans?.[0];
  if (!current) return { status: 400, body: { error: 'Спершу склади план' } };

  const forecast = await getForecast(profile.city, date);
  const taskList = (tasks ?? []).map((t) =>
    `- id=${t.id} | ${t.title} | type=${t.type} | P${t.priority} | ${t.estimate_min} хв | status=${t.status}` +
    (t.deadline ? ` | час: ${t.deadline}` : '')).join('\n');
  const notesBlock = await buildNotesBlock(supa, tasks ?? []);
  const travelBlock = await buildTravelBlock(supa, userId, tasks ?? [], profile.has_car);
  const user = `Поточний план:\n${JSON.stringify(current.slots)}\n\nЗадачі:\n${taskList}${notesBlock}\n\nНове обмеження: ${constraint}`;

  const result = await parseWithSchema(MODELS.replan,
    buildReplanSystem(profile, date, weatherLine(forecast), travelBlock), user, ReplanResultSchema, 'replan_result');
  const v = validatePlan(result);
  if (!v.ok) return { status: 502, body: { error: 'Не вдалось перепланувати, спробуй переформулювати' } };

  const { data: plan } = await supa.from('plans').insert({
    user_id: userId, date, version: current.version + 1,
    slots: result.slots, overflow: result.overflow, explanation: result.explanation,
    weather_snapshot: forecast,
  }).select().single();
  return { status: 200, body: { ...plan, changes: result.changes } };
}

app.post('/api/replan', requireUser, async (c) => {
  const { date, constraint } = await c.req.json<{ date: string; constraint: string }>();
  const r = await performReplan(c.get('supa'), c.get('userId'), date, constraint);
  return c.json(r.body, r.status);
});

app.post('/api/assist', requireUser, async (c) => {
  const { date, text } = await c.req.json<{ date: string; text: string }>();
  if (!text?.trim()) return c.json({ error: 'Порожнє повідомлення' }, 400);
  const supa = c.get('supa');
  const userId = c.get('userId');

  const { intent } = await parseWithSchema(MODELS.parse, buildAssistIntentSystem(), text, AssistIntentSchema, 'assist_intent');
  if (intent === 'question') {
    try {
      const answer = await answerQuestion(supa, userId, text);
      return c.json({ kind: 'answer', answer });
    } catch {
      return c.json({ error: 'Не вдалося відповісти, спробуй ще раз' }, 502);
    }
  }
  const r = await performReplan(supa, userId, date, text);
  if (r.status !== 200) return c.json(r.body, r.status);
  return c.json({ kind: 'plan', ...r.body });
});

app.post('/api/grocery', requireUser, async (c) => {
  const { task_id } = await c.req.json<{ task_id: string }>();
  const supa = c.get('supa');
  const userId = c.get('userId');
  const [{ data: task }, { data: profile }, { data: taskNotes }] = await Promise.all([
    supa.from('tasks').select('*').eq('id', task_id).single(),
    supa.from('profiles').select('daily_kcal_target').eq('user_id', userId).single(),
    supa.from('task_notes').select('text').eq('task_id', task_id),
  ]);
  if (!task) return c.json({ error: 'task not found' }, 404);

  const groceryInput = task.title + ((taskNotes?.length)
    ? `\n\nНотатки користувача:\n${taskNotes.map((n) => `- ${n.text}`).join('\n')}`
    : '');
  const result = await parseWithSchema(
    MODELS.grocery, buildGrocerySystem(profile?.daily_kcal_target), groceryInput, GroceryResultSchema, 'grocery_result',
  );

  await supa.from('task_items').delete().eq('task_id', task_id);
  await supa.from('task_items').insert(result.items.map((i) => ({
    task_id, user_id: userId, name: i.name, qty: i.qty,
  })));
  await supa.from('tasks').update({ kbju: result.kbju }).eq('id', task_id);
  return c.json(result);
});

app.post('/api/ask', requireUser, async (c) => {
  const { question } = await c.req.json<{ question: string }>();
  if (!question?.trim()) return c.json({ error: 'question required' }, 400);
  const supa = c.get('supa');
  const userId = c.get('userId');

  try {
    const answer = await answerQuestion(supa, userId, question);
    return c.json({ answer });
  } catch (e) {
    if (e instanceof Error && e.message === 'profile_not_found') {
      return c.json({ error: 'Профіль не знайдено — увійди ще раз або звернись до підтримки' }, 500);
    }
    console.error('ask: failed', e);
    return c.json({ error: 'Не вдалося відповісти, спробуй ще раз' }, 502);
  }
});

app.post('/api/telegram/webhook', async (c) => {
  if (!process.env.TELEGRAM_WEBHOOK_SECRET || c.req.header('X-Telegram-Bot-Api-Secret-Token') !== process.env.TELEGRAM_WEBHOOK_SECRET)
    return c.json({ ok: false }, 401);

  try {
    const update = await c.req.json();
    const msg = update.message;
    if (!msg?.text) return c.json({ ok: true });
    const chatId = msg.chat.id as number;
    const text = (msg.text as string).trim();
    const db = adminClient();

    if (text === '/start') {
      await sendTelegram(chatId, 'Привіт! Введи код звʼязки з додатка (Налаштування → Telegram).');
      return c.json({ ok: true });
    }

    const { data: linked } = await db.from('profiles').select('*').eq('telegram_chat_id', chatId).maybeSingle();

    if (!linked) {
      const { data: byCode } = await db.from('profiles').select('*').eq('telegram_link_code', text).maybeSingle();
      if (byCode) {
        await db.from('profiles').update({ telegram_chat_id: chatId, telegram_link_code: null }).eq('user_id', byCode.user_id);
        await sendTelegram(chatId, '✅ Звʼязано! Тепер кидай сюди думки — я перетворю їх на задачі.');
      } else {
        await sendTelegram(chatId, 'Не впізнаю. Введи код звʼязки з додатка (Налаштування → Telegram).');
      }
      return c.json({ ok: true });
    }

    const userId = linked.user_id as string;

    const { intent } = await parseWithSchema(MODELS.parse, buildIntentSystem(), text, IntentSchema, 'intent');
    if (intent === 'question') {
      try {
        const answer = await answerQuestion(db, userId, text);
        await sendTelegram(chatId, answer);
      } catch (e) {
        console.error('telegram webhook: answerQuestion failed', e);
        await sendTelegram(chatId, 'Не вдалося відповісти, спробуй ще раз.');
      }
      return c.json({ ok: true });
    }

    // capture: parse + insert від імені юзера (service role)
    const { data: existing } = await db.from('tasks').select('id,title').eq('user_id', userId).in('status', ['inbox', 'today']).limit(50);
    const { data: locations } = await db.from('locations').select('id,name').eq('user_id', userId);
    const locs = locations ?? [];
    const { data: dump } = await db.from('dumps').insert({ user_id: userId, raw_text: text, source: 'telegram' }).select().single();
    const system = buildParseSystem(linked, existing ?? [], kyivNow(), locs.map((l) => ({ name: l.name })));
    try {
      const result = normalizeParsed(await parseWithSchema(MODELS.parse, system, text, ParseResultSchema, 'parse_result'));
      await db.from('dumps').update({ status: 'parsed' }).eq('id', dump!.id);
      const fresh = result.tasks.filter((t) => !t.duplicate_of);
      if (fresh.length) {
        const locByName = new Map(locs.map((l) => [l.name.toLowerCase(), l.id]));
        await db.from('tasks').insert(fresh.map((t) => ({
          user_id: userId, dump_id: dump!.id, title: t.title, type: t.type, priority: t.priority,
          estimate_min: t.estimate_min, deadline: t.deadline, tags: t.tags,
          is_outdoor: t.is_outdoor, is_important: t.is_important, bring_items: t.bring_items,
          status: t.today ? 'today' : 'inbox',
          scheduled_date: t.today ? kyivToday() : null,
          location_id: t.location_name ? (locByName.get(t.location_name.toLowerCase()) ?? null) : null,
        })));
        await sendTelegram(chatId, `📥 Додав:\n${fresh.map((t) => `• ${t.title} (P${t.priority}, ${t.estimate_min} хв)`).join('\n')}`);
        // Auto-weave: якщо на сьогодні вже є план — вплітаємо нові задачі в нього.
        const todayNew = fresh.filter((t) => t.today);
        if (todayNew.length) {
          const { data: planRows } = await db.from('plans').select('id').eq('user_id', userId).eq('date', kyivToday()).limit(1);
          if (planRows?.length) {
            try {
              const titles = todayNew.map((t) => `«${t.title}»`).join(', ');
              const r = await performReplan(db, userId, kyivToday(),
                `Додано нові задачі: ${titles}. Вбудуй їх у план за пріоритетом і локаціями; менш пріоритетні можеш винести в overflow.`);
              if (r.status === 200 && Array.isArray((r.body as { changes?: string[] }).changes)) {
                const changes = (r.body as { changes: string[] }).changes;
                await sendTelegram(chatId, `🔄 План оновлено:\n${changes.map((ch) => `— ${ch}`).join('\n')}`);
              }
            } catch (e) {
              console.error('telegram auto-weave failed', e);
            }
          }
        }
      } else {
        await sendTelegram(chatId, result.message ?? 'Не знайшов задач у повідомленні 🤔');
      }
    } catch {
      await db.from('dumps').update({ status: 'failed' }).eq('id', dump!.id);
      await sendTelegram(chatId, 'Щось пішло не так, спробуй ще раз.');
    }
    return c.json({ ok: true });
  } catch (e) {
    console.error('telegram webhook error', e);
    return c.json({ ok: true });
  }
});

app.post('/api/account/wipe', requireUser, async (c) => {
  const userId = c.get('userId');
  const db = adminClient();
  let hadError = false;
  for (const table of ['notifications', 'task_items', 'plans', 'tasks', 'dumps'] as const) {
    const { error } = await db.from(table).delete().eq('user_id', userId);
    if (error) {
      hadError = true;
      console.error(`account/wipe: failed to delete from ${table}`, error);
    }
  }
  const { error: profileError } = await db.from('profiles').update({
    rules_text: '', telegram_chat_id: null, telegram_link_code: null,
    name: '', city: '', work_hours: { start: '09:00', end: '18:00' },
    energy_window: 'morning', has_car: false, travel_minutes: 30, daily_kcal_target: null,
  }).eq('user_id', userId);
  if (profileError) {
    hadError = true;
    console.error('account/wipe: failed to reset profile', profileError);
  }
  if (hadError) return c.json({ error: 'Не всі дані вдалося видалити, спробуй ще раз' }, 500);
  return c.json({ ok: true });
});

app.post('/internal/cron', async (c) => {
  if (!process.env.CRON_SECRET || c.req.header('x-cron-secret') !== process.env.CRON_SECRET) return c.json({ ok: false }, 401);
  const r = await runCron();
  return c.json({ ok: true, ...r });
});
