import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { SupabaseClient } from '@supabase/supabase-js';
import { requireUser } from './lib/auth.js';

type Vars = {
  userId: string;
  supa: SupabaseClient;
};

export const app = new Hono<{ Variables: Vars }>();

app.use('*', cors({ origin: (o) => o ?? '*', allowHeaders: ['Authorization', 'Content-Type'] }));

app.get('/api/health', (c) => c.json({ ok: true }));

app.get('/api/me', requireUser, (c) => c.json({ userId: c.get('userId') }));
