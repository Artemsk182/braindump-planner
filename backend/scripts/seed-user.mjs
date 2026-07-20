import { createClient } from '@supabase/supabase-js';

const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const email = 'demo@braindump.app';
const password = process.env.DEMO_PASSWORD ?? 'Demo1234!';

const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
if (error) throw error;
await admin.from('profiles').insert({
  user_id: data.user.id,
  name: 'Артем',
  city: 'Kyiv',
  work_hours: { start: '09:00', end: '18:00' },
  energy_window: 'morning',
  has_car: true,
  travel_minutes: 30,
  rules_text: 'Якщо корпоратив або алкоголь — без авто, додай більше часу на дорогу. Перед важливими зустрічами буфер 20 хв.',
});
console.log('seeded', data.user.id);
