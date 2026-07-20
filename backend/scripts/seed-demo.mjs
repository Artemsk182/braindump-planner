import { createClient } from '@supabase/supabase-js';

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const { data: prof } = await db.from('profiles').select('user_id').limit(1).single();
const uid = prof.user_id;
const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

await db.from('tasks').insert([
  { user_id: uid, title: 'Підготувати звіт для клієнта', priority: 1, estimate_min: 90, status: 'done', scheduled_date: y },
  { user_id: uid, title: 'Оплатити комуналку', priority: 2, estimate_min: 15, status: 'done', scheduled_date: y },
  { user_id: uid, title: 'Пробіжка в парку', priority: 3, estimate_min: 45, status: 'today', scheduled_date: y, is_outdoor: true },
  { user_id: uid, title: 'Записатись до стоматолога', priority: 2, estimate_min: 10, status: 'inbox' },
]);
console.log('demo data seeded');
