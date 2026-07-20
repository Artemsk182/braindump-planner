import { createMiddleware } from 'hono/factory';
import { userClient } from './supabase.js';

export const requireUser = createMiddleware(async (c, next) => {
  const header = c.req.header('Authorization') ?? '';
  const jwt = header.replace(/^Bearer\s+/i, '');
  if (!jwt) return c.json({ error: 'no token' }, 401);
  const supa = userClient(jwt);
  const { data, error } = await supa.auth.getUser(jwt);
  if (error || !data.user) return c.json({ error: 'invalid token' }, 401);
  c.set('userId', data.user.id);
  c.set('supa', supa);
  await next();
});
