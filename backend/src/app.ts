import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { SupabaseClient } from '@supabase/supabase-js';
import { requireUser } from './lib/auth.js';
import { MODELS, openai, parseWithSchema } from './lib/openai.js';
import { ParseResultSchema } from './lib/schemas.js';
import { buildParseSystem } from './lib/prompts.js';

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
