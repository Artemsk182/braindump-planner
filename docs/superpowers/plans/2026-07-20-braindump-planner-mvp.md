# BrainDump Planner MVP — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Побудувати й задеплоїти MVP «BrainDump Planner»: brain dump (текст/голос) → AI-парсинг у задачі → реалістичний таймлайн дня, з погодою, Telegram-ботом і grocery-чеклистами з КБЖУ.

**Architecture:** Монорепо з двома Vercel-проектами: `frontend/` (Next.js SPA, mobile-first) і `backend/` (Hono на Vercel serverless — всі AI-виклики, Telegram, cron). Supabase (EU) = Postgres + Auth + RLS; CRUD задач іде з фронта напряму через supabase-js під RLS, усе AI/інтеграції — через бекенд із перевіркою Supabase JWT. `pg_cron` кожні 10 хв смикає `POST /internal/cron`.

**Tech Stack:** Next.js 15 (App Router, Tailwind), Hono ^4, @supabase/supabase-js ^2, openai ^4 (structured outputs через zod), zod ^3, vitest ^3, Open-Meteo API (без ключа), Telegram Bot API.

**Spec:** `docs/superpowers/specs/2026-07-20-braindump-planner-design.md`

## Global Constraints

- **⏸ Supabase відкладено:** живий Supabase-проект буде на ІНШОМУ акаунті й підключається пізніше. Зараз: писати всі міграції/сіди/код як заплановано, але НЕ створювати проект і НЕ застосовувати міграції (Task 2 Steps 2–4, pg_cron у Task 18 Step 5, Supabase-env у Task 5 — deferred). Env-значення Supabase лишати плейсхолдерами в `.env.example`. Усе, що вимагає живої БД/auth, перевіряється після підключення акаунта.

- Node 20, TypeScript `strict: true` в обох проектах.
- UI-мова: українська. Мобільний в'юпорт 375px — головний; таби знизу: Capture / Inbox / Today / ⚙.
- Моделі OpenAI: `gpt-4o-mini` (parse, grocery), `gpt-4o` (plan, replan), `gpt-4o-transcribe` (голос). Задаються констант-мапою в `backend/src/lib/openai.ts`, не хардкодяться в роутах.
- OpenAI-ключ існує ТІЛЬКИ в env бекенда. Фронт ніколи не звертається до OpenAI.
- Supabase-проект у регіоні EU (Frankfurt). RLS увімкнено на всіх таблицях.
- Реєстрація закрита (Supabase Auth → "Allow new users to sign up" = off). Один тест-юзер.
- Env бекенда: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `CRON_SECRET`, `FRONTEND_URL`.
- Env фронта: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL`.
- Час у слотах плану — рядки `"HH:MM"` локального часу користувача; дати — `"YYYY-MM-DD"`.
- Коміт після кожної таски. Тести бекенда — vitest (`cd backend && npx vitest run`).
- AI-роути на Vercel: `maxDuration: 60`.

## File Structure (кінцевий стан)

```
frontend/
  app/{layout.tsx, page.tsx, globals.css}
  app/login/page.tsx
  app/capture/page.tsx
  app/inbox/page.tsx
  app/today/page.tsx
  app/settings/page.tsx
  app/privacy/page.tsx
  components/{AuthGate.tsx, TabBar.tsx, TaskCard.tsx, Timeline.tsx, RecordButton.tsx, GroceryChecklist.tsx}
  lib/{supabase.ts, api.ts, types.ts}
backend/
  api/index.ts                  # Vercel entry → Hono app
  src/app.ts                    # маршрути, CORS, auth middleware wiring
  src/lib/{supabase.ts, auth.ts, openai.ts, schemas.ts, prompts.ts, planner.ts, weather.ts, telegram.ts, cron.ts}
  test/{schemas.test.ts, planner.test.ts, prompts.test.ts, weather.test.ts, cron.test.ts}
  scripts/seed-user.mjs
  vercel.json
supabase/migrations/{001_init.sql, 002_pg_cron.sql}
```

---

# Phase 0 — Скелет, БД, auth, деплой (день 1)

### Task 1: Монорепо-скелет

**Files:**
- Create: `frontend/` (via create-next-app), `backend/package.json`, `backend/tsconfig.json`, `backend/api/index.ts`, `backend/src/app.ts`, `backend/vercel.json`, `.gitignore`, `README.md`

**Interfaces:**
- Produces: Hono app export `app` з `GET /api/health` → `{ ok: true }`; фронт стартує на :3000, бек локально через `vercel dev` або `tsx watch` на :3001.

- [ ] **Step 1: Створити Next.js фронт**

```powershell
npx create-next-app@latest frontend --ts --tailwind --app --no-src-dir --import-alias "@/*" --use-npm --yes
```

- [ ] **Step 2: Створити бекенд-пакет**

`backend/package.json`:
```json
{
  "name": "braindump-backend",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/dev.ts",
    "test": "vitest run",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@hono/node-server": "^1.13.0",
    "@supabase/supabase-js": "^2.45.0",
    "hono": "^4.6.0",
    "openai": "^4.90.0",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/node": "^20.14.0",
    "tsx": "^4.19.0",
    "typescript": "^5.6.0",
    "vitest": "^3.0.0"
  }
}
```

`backend/tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler",
    "strict": true, "skipLibCheck": true, "esModuleInterop": true,
    "types": ["node"]
  },
  "include": ["src", "api", "test"]
}
```

`backend/src/app.ts`:
```ts
import { Hono } from 'hono';
import { cors } from 'hono/cors';

export const app = new Hono();

app.use('*', cors({ origin: (o) => o ?? '*', allowHeaders: ['Authorization', 'Content-Type'] }));

app.get('/api/health', (c) => c.json({ ok: true }));
```

`backend/api/index.ts` (Vercel entry):
```ts
import { handle } from 'hono/vercel';
import { app } from '../src/app.js';

export const config = { maxDuration: 60 };
export default handle(app);
```

`backend/src/dev.ts` (локальний запуск):
```ts
import { serve } from '@hono/node-server';
import { app } from './app.js';
serve({ fetch: app.fetch, port: 3001 }, (i) => console.log(`backend on :${i.port}`));
```

`backend/vercel.json`:
```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/api/index" }] }
```

- [ ] **Step 3: Встановити залежності й перевірити**

```powershell
cd backend; npm install; npm run typecheck
```
Expected: без помилок. Потім `npm run dev` і `curl http://localhost:3001/api/health` → `{"ok":true}`.

- [ ] **Step 4: `.gitignore` в корені** (доповнити): `node_modules/`, `.next/`, `.env*`, `.vercel/`.

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "chore: scaffold frontend (Next.js) and backend (Hono) monorepo"
```

---

### Task 2: Supabase — схема, RLS, тест-юзер

**Files:**
- Create: `supabase/migrations/001_init.sql`, `backend/scripts/seed-user.mjs`

**Interfaces:**
- Produces: таблиці `profiles`, `dumps`, `tasks`, `task_items`, `plans`, `notifications` з RLS `user_id = auth.uid()`; тест-юзер `demo@braindump.app`.

- [ ] **Step 1: Написати міграцію**

`supabase/migrations/001_init.sql`:
```sql
create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null default '',
  city text not null default 'Kyiv',
  work_hours jsonb not null default '{"start":"09:00","end":"18:00"}',
  energy_window text not null default 'morning' check (energy_window in ('morning','afternoon','evening')),
  has_car boolean not null default false,
  travel_minutes int not null default 30,
  rules_text text not null default '',
  daily_kcal_target int,
  telegram_chat_id bigint,
  telegram_link_code text,
  created_at timestamptz not null default now()
);

create table public.dumps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  raw_text text not null,
  source text not null check (source in ('web_text','web_voice','telegram')),
  status text not null default 'new' check (status in ('new','parsed','failed')),
  created_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  dump_id uuid references public.dumps on delete set null,
  title text not null,
  type text not null default 'task' check (type in ('task','meeting','grocery')),
  priority int not null default 2 check (priority between 1 and 3),
  estimate_min int not null default 30,
  deadline timestamptz,
  tags text[] not null default '{}',
  status text not null default 'inbox' check (status in ('inbox','today','done','backlog')),
  scheduled_date date,
  is_outdoor boolean not null default false,
  is_important boolean not null default false,
  bring_items text[] not null default '{}',
  kbju jsonb,
  created_at timestamptz not null default now()
);

create table public.task_items (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  qty text not null default '',
  is_bought boolean not null default false
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  version int not null default 1,
  slots jsonb not null default '[]',
  overflow jsonb not null default '[]',
  explanation text not null default '',
  weather_snapshot jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, date, version)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('leave','conflict','weather','bring')),
  dedup_key text not null unique,
  payload jsonb not null default '{}',
  sent_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.dumps enable row level security;
alter table public.tasks enable row level security;
alter table public.task_items enable row level security;
alter table public.plans enable row level security;
alter table public.notifications enable row level security;

create policy "own profile" on public.profiles for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own dumps" on public.dumps for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own tasks" on public.tasks for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own task_items" on public.task_items for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own plans" on public.plans for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own notifications" on public.notifications for select using (user_id = auth.uid());
```

- [ ] **Step 2: Створити Supabase-проект (регіон EU Frankfurt) і застосувати міграцію.** Через Supabase MCP `apply_migration`, або дашборд → SQL Editor → вставити вміст `001_init.sql` → Run. Expected: 6 таблиць у Table Editor.

- [ ] **Step 3: Закрити реєстрацію.** Dashboard → Authentication → Sign In / Up → вимкнути "Allow new users to sign up".

- [ ] **Step 4: Сід тест-юзера**

`backend/scripts/seed-user.mjs`:
```js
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
```

Run: `cd backend; $env:SUPABASE_URL='...'; $env:SUPABASE_SERVICE_ROLE_KEY='...'; node scripts/seed-user.mjs`
Expected: `seeded <uuid>`.

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: supabase schema with RLS + demo user seed script"
```

---

### Task 3: Бекенд — auth middleware і клієнти Supabase

**Files:**
- Create: `backend/src/lib/supabase.ts`, `backend/src/lib/auth.ts`
- Modify: `backend/src/app.ts`

**Interfaces:**
- Produces: `requireUser` (Hono middleware) → кладе `c.set('userId', string)` і `c.set('supa', SupabaseClient)` (клієнт із JWT користувача, під RLS); `adminClient()` → service-role клієнт для cron/telegram.

- [ ] **Step 1: Клієнти**

`backend/src/lib/supabase.ts`:
```ts
import { createClient, SupabaseClient } from '@supabase/supabase-js';

export function adminClient(): SupabaseClient {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
}

export function userClient(jwt: string): SupabaseClient {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${jwt}` } },
  });
}
```

- [ ] **Step 2: Middleware**

`backend/src/lib/auth.ts`:
```ts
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
```

- [ ] **Step 3: Тестовий захищений роут** — в `backend/src/app.ts` додати:

```ts
import { requireUser } from './lib/auth.js';
// ...
app.get('/api/me', requireUser, (c) => c.json({ userId: c.get('userId' as never) }));
```

- [ ] **Step 4: Перевірка вручну.** `npm run dev`; `curl http://localhost:3001/api/me` → 401. З валідним токеном (візьми з фронта після Task 4 або через `supabase.auth.signInWithPassword` у node-repl) → `{ userId }`. Мінімум зараз: 401-гілка працює.

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: backend auth middleware verifying Supabase JWT"
```

---

### Task 4: Фронт — логін, guard, таби, API-хелпер

**Files:**
- Create: `frontend/lib/supabase.ts`, `frontend/lib/api.ts`, `frontend/lib/types.ts`, `frontend/components/AuthGate.tsx`, `frontend/components/TabBar.tsx`, `frontend/app/login/page.tsx`
- Modify: `frontend/app/layout.tsx`, `frontend/app/page.tsx`

**Interfaces:**
- Produces: `supabase` singleton; `api<T>(path, init?)` — fetch до `NEXT_PUBLIC_API_URL` з Bearer-токеном; `<AuthGate>` редіректить на `/login` без сесії; `<TabBar/>` — нижня навігація.

- [ ] **Step 1: Клієнт і хелпер**

`frontend/lib/supabase.ts`:
```ts
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);
```

`frontend/lib/api.ts`:
```ts
import { supabase } from './supabase';

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}`);
  return res.json() as Promise<T>;
}
```

`frontend/lib/types.ts`:
```ts
export type TaskType = 'task' | 'meeting' | 'grocery';
export type TaskStatus = 'inbox' | 'today' | 'done' | 'backlog';

export interface Task {
  id: string; user_id: string; dump_id: string | null;
  title: string; type: TaskType; priority: 1 | 2 | 3;
  estimate_min: number; deadline: string | null; tags: string[];
  status: TaskStatus; scheduled_date: string | null;
  is_outdoor: boolean; is_important: boolean; bring_items: string[];
  kbju: { kcal: number; protein_g: number; fat_g: number; carbs_g: number } | null;
}

export interface PlanSlot {
  task_id: string | null;
  kind: 'task' | 'buffer' | 'travel' | 'meal';
  start: string; end: string; note: string | null;
}

export interface Plan {
  id: string; date: string; version: number;
  slots: PlanSlot[];
  overflow: { task_id: string; reason: string }[];
  explanation: string;
}
```

- [ ] **Step 2: AuthGate, TabBar, login**

`frontend/components/AuthGate.tsx`:
```tsx
'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const router = useRouter();
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) router.replace('/login');
      else setReady(true);
    });
  }, [router]);
  if (!ready) return <div className="p-8 text-center text-gray-400">Завантаження…</div>;
  return <>{children}</>;
}
```

`frontend/components/TabBar.tsx`:
```tsx
'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const tabs = [
  { href: '/capture', label: '🎙 Дамп' },
  { href: '/inbox', label: '📥 Inbox' },
  { href: '/today', label: '📅 Сьогодні' },
  { href: '/settings', label: '⚙️' },
];

export default function TabBar() {
  const path = usePathname();
  return (
    <nav className="fixed bottom-0 inset-x-0 flex border-t bg-white">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href}
          className={`flex-1 py-3 text-center text-sm ${path === t.href ? 'font-bold text-blue-600' : 'text-gray-500'}`}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
```

`frontend/app/login/page.tsx`:
```tsx
'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setErr('Невірний email або пароль');
    else router.replace('/capture');
  }

  return (
    <main className="mx-auto max-w-sm p-6 pt-20">
      <h1 className="mb-6 text-2xl font-bold">BrainDump Planner</h1>
      <form onSubmit={submit} className="space-y-3">
        <input className="w-full rounded border p-3" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="w-full rounded border p-3" type="password" placeholder="Пароль" value={password} onChange={(e) => setPassword(e.target.value)} />
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button className="w-full rounded bg-blue-600 p-3 font-semibold text-white">Увійти</button>
      </form>
    </main>
  );
}
```

`frontend/app/page.tsx` — редірект:
```tsx
import { redirect } from 'next/navigation';
export default function Home() { redirect('/capture'); }
```

У `frontend/app/layout.tsx` лишити стандартний каркас, додати `<meta name="viewport" content="width=device-width, initial-scale=1" />` (Next робить це дефолтно — перевірити) і `lang="uk"`.

- [ ] **Step 3: `.env.local` фронта** (не комітиться): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL=http://localhost:3001`.

- [ ] **Step 4: Перевірка вручну.** `cd frontend; npm run dev` → `/login` → вхід demo-кредами → редірект на `/capture` (поки 404 — норм, сторінка в Task 7). Логін без пароля → помилка.

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: frontend auth (login, gate, tabbar, api helper)"
```

---

### Task 5: Деплой обох проектів на Vercel

**Files:** без нових файлів; env у Vercel.

- [ ] **Step 1:** `cd frontend; npx vercel --prod` (створити проект `braindump-frontend`, root = `frontend`). Задати env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL` (URL бекенда після Step 2 — оновити й редеплоїти).
- [ ] **Step 2:** `cd backend; npx vercel --prod` (проект `braindump-backend`). Env: усі з Global Constraints (Telegram-и можна поки порожні).
- [ ] **Step 3:** Перевірити: `https://<backend>/api/health` → `{"ok":true}`; фронт відкривається, логін працює з телефона.
- [ ] **Step 4: Commit** (якщо зʼявились зміни конфігів): `git add -A; git commit -m "chore: deploy config for vercel"`

---

# Phase 1 — Core: Capture → Parse → Inbox (день 2)

### Task 6: Zod-схеми AI-відповідей + OpenAI-клієнт

**Files:**
- Create: `backend/src/lib/schemas.ts`, `backend/src/lib/openai.ts`, `backend/test/schemas.test.ts`, `backend/vitest.config.ts` (дефолтний, якщо потрібен)

**Interfaces:**
- Produces: `ParseResultSchema`, `PlanResultSchema`, `ReplanResultSchema`, `GroceryResultSchema` (zod) + виведені типи `ParseResult`, `PlanResult`, `ReplanResult`, `GroceryResult`; `MODELS = { parse, plan, replan, grocery, transcribe }`; `openai` singleton; `parseWithSchema(model, system, user, schema, name)` — виклик structured output з 1 retry.

- [ ] **Step 1: Failing test**

`backend/test/schemas.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { ParseResultSchema, PlanResultSchema } from '../src/lib/schemas.js';

describe('ParseResultSchema', () => {
  it('accepts a valid parse result', () => {
    const r = ParseResultSchema.parse({
      tasks: [{
        title: 'Купити ліки', type: 'task', priority: 1, estimate_min: 30,
        deadline: null, tags: ['побут'], is_outdoor: false, is_important: false,
        today: true, duplicate_of: null, bring_items: [],
      }],
      message: null,
    });
    expect(r.tasks[0].priority).toBe(1);
  });
  it('rejects priority 5', () => {
    expect(() => ParseResultSchema.parse({
      tasks: [{ title: 'x', type: 'task', priority: 5, estimate_min: 10, deadline: null,
        tags: [], is_outdoor: false, is_important: false, today: false, duplicate_of: null, bring_items: [] }],
      message: null,
    })).toThrow();
  });
});

describe('PlanResultSchema', () => {
  it('accepts slots with HH:MM times', () => {
    const r = PlanResultSchema.parse({
      slots: [{ task_id: 'abc', kind: 'task', start: '09:00', end: '10:30', note: null }],
      overflow: [{ task_id: 'x', reason: 'задач більше ніж годин' }],
      explanation: 'Важке зранку.',
    });
    expect(r.slots).toHaveLength(1);
  });
  it('rejects bad time format', () => {
    expect(() => PlanResultSchema.parse({
      slots: [{ task_id: null, kind: 'task', start: '9am', end: '10:00', note: null }],
      overflow: [], explanation: '',
    })).toThrow();
  });
});
```

- [ ] **Step 2: Run** `cd backend; npx vitest run` → FAIL (module not found).

- [ ] **Step 3: Імплементація**

`backend/src/lib/schemas.ts`:
```ts
import { z } from 'zod';

const HHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const ParsedTaskSchema = z.object({
  title: z.string(),
  type: z.enum(['task', 'meeting', 'grocery']),
  priority: z.number().int().min(1).max(3),
  estimate_min: z.number().int().min(5).max(480),
  deadline: z.string().nullable(), // ISO datetime або null
  tags: z.array(z.string()),
  is_outdoor: z.boolean(),
  is_important: z.boolean(),
  today: z.boolean(),
  duplicate_of: z.string().nullable(), // id наявної схожої задачі
  bring_items: z.array(z.string()),
});

export const ParseResultSchema = z.object({
  tasks: z.array(ParsedTaskSchema),
  message: z.string().nullable(), // для порожнього/незадачного дампу
});

export const PlanSlotSchema = z.object({
  task_id: z.string().nullable(),
  kind: z.enum(['task', 'buffer', 'travel', 'meal']),
  start: HHMM,
  end: HHMM,
  note: z.string().nullable(),
});

export const PlanResultSchema = z.object({
  slots: z.array(PlanSlotSchema),
  overflow: z.array(z.object({ task_id: z.string(), reason: z.string() })),
  explanation: z.string(),
});

export const ReplanResultSchema = PlanResultSchema.extend({
  changes: z.array(z.string()),
});

export const GroceryResultSchema = z.object({
  items: z.array(z.object({ name: z.string(), qty: z.string() })),
  kbju: z.object({
    kcal: z.number(), protein_g: z.number(), fat_g: z.number(), carbs_g: z.number(),
  }),
  tip: z.string(),
});

export type ParsedTask = z.infer<typeof ParsedTaskSchema>;
export type ParseResult = z.infer<typeof ParseResultSchema>;
export type PlanSlot = z.infer<typeof PlanSlotSchema>;
export type PlanResult = z.infer<typeof PlanResultSchema>;
export type ReplanResult = z.infer<typeof ReplanResultSchema>;
export type GroceryResult = z.infer<typeof GroceryResultSchema>;
```

`backend/src/lib/openai.ts`:
```ts
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import type { z } from 'zod';

export const openai = new OpenAI();

export const MODELS = {
  parse: 'gpt-4o-mini',
  plan: 'gpt-4o',
  replan: 'gpt-4o',
  grocery: 'gpt-4o-mini',
  transcribe: 'gpt-4o-transcribe',
} as const;

export async function parseWithSchema<S extends z.ZodTypeAny>(
  model: string, system: string, user: string, schema: S, name: string,
): Promise<z.infer<S>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const completion = await openai.beta.chat.completions.parse({
        model,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        response_format: zodResponseFormat(schema, name),
      });
      const parsed = completion.choices[0].message.parsed;
      if (parsed) return parsed;
    } catch (e) {
      if (attempt === 1) throw e;
    }
  }
  throw new Error('AI response validation failed');
}
```

- [ ] **Step 4: Run** `npx vitest run` → PASS (4 tests).

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: zod schemas for AI structured outputs + openai client"
```

---

### Task 7: Промпти parse + ендпоінти /api/transcribe і /api/parse

**Files:**
- Create: `backend/src/lib/prompts.ts`, `backend/test/prompts.test.ts`
- Modify: `backend/src/app.ts`

**Interfaces:**
- Consumes: `parseWithSchema`, `ParseResultSchema`, `requireUser`.
- Produces: `buildParsePrompt(profile, existingTasks, now)` → `{system, user}` частина без дампу; `POST /api/transcribe` (multipart `audio`) → `{ text }`; `POST /api/parse` body `{ text, source, insert }` → `{ dump_id, result: ParseResult, inserted: Task[] }` (inserted порожній якщо `insert=false`).

- [ ] **Step 1: Failing test**

`backend/test/prompts.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { buildParseSystem } from '../src/lib/prompts.js';

describe('buildParseSystem', () => {
  const profile = {
    name: 'Артем', city: 'Kyiv', work_hours: { start: '09:00', end: '18:00' },
    energy_window: 'morning', has_car: true, travel_minutes: 30,
    rules_text: 'корпоратив — без авто',
  };
  it('includes profile rules and existing tasks for dedup', () => {
    const s = buildParseSystem(profile as never, [{ id: 't1', title: 'Купити ліки' }], '2026-07-20T10:00:00');
    expect(s).toContain('корпоратив — без авто');
    expect(s).toContain('Купити ліки');
    expect(s).toContain('2026-07-20');
  });
});
```

- [ ] **Step 2: Run** → FAIL.

- [ ] **Step 3: Імплементація**

`backend/src/lib/prompts.ts`:
```ts
export interface ProfileCtx {
  name: string; city: string;
  work_hours: { start: string; end: string };
  energy_window: string; has_car: boolean; travel_minutes: number;
  rules_text: string; daily_kcal_target?: number | null;
}

export function profileBlock(p: ProfileCtx): string {
  return [
    `Користувач: ${p.name}, місто ${p.city}.`,
    `Робочі години: ${p.work_hours.start}–${p.work_hours.end}. Вікно високої енергії: ${p.energy_window}.`,
    `Авто: ${p.has_car ? 'є' : 'немає'}. Типовий час на дорогу: ${p.travel_minutes} хв.`,
    p.rules_text ? `Особисті правила користувача (обовʼязково враховуй): ${p.rules_text}` : '',
  ].filter(Boolean).join('\n');
}

export function buildParseSystem(
  profile: ProfileCtx,
  existing: { id: string; title: string }[],
  nowIso: string,
): string {
  return `Ти — асистент-планувальник. Користувач вивалює потік думок ("brain dump") українською.
Розбий його на окремі задачі. Сьогодні: ${nowIso}.
${profileBlock(profile)}

Правила:
- type: "meeting" якщо є конкретний час зустрічі/події (deadline = ISO datetime початку, estimate_min = тривалість, дефолт 60);
  "grocery" якщо це покупки продуктів або приготування страви; інакше "task".
- priority: 1 = терміново/важливо, 2 = звичайне, 3 = може почекати.
- estimate_min: чесна оцінка тривалості.
- today: true якщо задачу явно треба або логічно зробити сьогодні.
- is_outdoor: true для активностей просто неба (прогулянка, пробіжка, ринок).
- is_important: true для критичних зустрічей/дедлайнів.
- bring_items: речі, які користувач згадав узяти з собою.
- Дублікати: якщо задача збігається з наявною зі списку нижче — постав duplicate_of = її id.
- Якщо в тексті немає жодної задачі — tasks: [], message: коротке дружнє пояснення українською.

Наявні задачі користувача (для пошуку дублікатів):
${existing.map((t) => `- ${t.id}: ${t.title}`).join('\n') || '(немає)'}`;
}
```

У `backend/src/app.ts` додати:
```ts
import { MODELS, openai, parseWithSchema } from './lib/openai.js';
import { ParseResultSchema } from './lib/schemas.js';
import { buildParseSystem } from './lib/prompts.js';
import type { SupabaseClient } from '@supabase/supabase-js';

type Vars = { userId: string; supa: SupabaseClient };
// оголосити app як: const app = new Hono<{ Variables: Vars }>() — оновити існуючу декларацію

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
```

- [ ] **Step 4: Run tests** `npx vitest run` → PASS. Ручна перевірка з реальним ключем: `POST /api/parse` з `{"text":"завтра о 14 зустріч з Олею, купити молоко, і на вечерю борщ","source":"web_text","insert":false}` (з Bearer-токеном) → 3 задачі типів meeting/task/grocery.

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: /api/transcribe and /api/parse with dedup-aware parse prompt"
```

---

### Task 8: Фронт — Capture (текст + голос)

**Files:**
- Create: `frontend/app/capture/page.tsx`, `frontend/components/RecordButton.tsx`

**Interfaces:**
- Consumes: `api`, `/api/transcribe`, `/api/parse` (з `insert:false`), `sessionStorage` для передачі результату в Inbox.
- Produces: після «Розібрати» результат parse зберігається в `sessionStorage['pendingParse']` і редірект на `/inbox`.

- [ ] **Step 1: RecordButton**

`frontend/components/RecordButton.tsx`:
```tsx
'use client';
import { useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function RecordButton({ onText }: { onText: (t: string) => void }) {
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const [state, setState] = useState<'idle' | 'rec' | 'busy'>('idle');

  async function toggle() {
    if (state === 'rec') { rec.current?.stop(); return; }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
    const r = new MediaRecorder(stream, { mimeType: mime });
    chunks.current = [];
    r.ondataavailable = (e) => chunks.current.push(e.data);
    r.onstop = async () => {
      setState('busy');
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks.current, { type: mime });
      const form = new FormData();
      form.append('audio', blob, mime === 'audio/webm' ? 'dump.webm' : 'dump.mp4');
      const { data } = await supabase.auth.getSession();
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/transcribe`, {
        method: 'POST', body: form,
        headers: { Authorization: `Bearer ${data.session?.access_token}` },
      });
      const json = await res.json();
      onText(json.text ?? '');
      setState('idle');
    };
    r.start();
    rec.current = r;
    setState('rec');
  }

  return (
    <button onClick={toggle} disabled={state === 'busy'}
      className={`h-16 w-16 rounded-full text-2xl text-white ${state === 'rec' ? 'animate-pulse bg-red-500' : 'bg-blue-600'}`}>
      {state === 'busy' ? '…' : state === 'rec' ? '■' : '🎙'}
    </button>
  );
}
```

- [ ] **Step 2: Capture-сторінка**

`frontend/app/capture/page.tsx`:
```tsx
'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthGate from '@/components/AuthGate';
import TabBar from '@/components/TabBar';
import RecordButton from '@/components/RecordButton';
import { api } from '@/lib/api';

export default function Capture() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const router = useRouter();

  async function parse() {
    setBusy(true); setErr('');
    try {
      const res = await api<{ dump_id: string; result: unknown }>('/api/parse', {
        method: 'POST',
        body: JSON.stringify({ text, source: 'web_text', insert: false }),
      });
      sessionStorage.setItem('pendingParse', JSON.stringify(res));
      router.push('/inbox');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Помилка');
    } finally { setBusy(false); }
  }

  return (
    <AuthGate>
      <main className="mx-auto max-w-md p-4 pb-24">
        <h1 className="mb-3 text-xl font-bold">Що в голові?</h1>
        <textarea value={text} onChange={(e) => setText(e.target.value)}
          rows={8} className="w-full rounded-xl border p-3"
          placeholder="Вивали все підряд: справи, зустрічі, покупки…" />
        <div className="mt-4 flex items-center gap-4">
          <RecordButton onText={(t) => setText((cur) => (cur ? cur + ' ' : '') + t)} />
          <button onClick={parse} disabled={busy || !text.trim()}
            className="flex-1 rounded-xl bg-blue-600 p-4 font-semibold text-white disabled:opacity-40">
            {busy ? 'AI розбирає…' : 'Розібрати ✨'}
          </button>
        </div>
        {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
      </main>
      <TabBar />
    </AuthGate>
  );
}
```

- [ ] **Step 3: Перевірка вручну.** Dev-режим: надиктувати/надрукувати «купити молоко, завтра зустріч о 14» → «Розібрати» → редірект на /inbox (поки порожній — далі Task 9). У Network — успішний /api/parse.

- [ ] **Step 4: Commit**

```powershell
git add -A; git commit -m "feat: capture screen with voice recording via whisper"
```

---

### Task 9: Фронт — Inbox review і CRUD задач

**Files:**
- Create: `frontend/app/inbox/page.tsx`, `frontend/components/TaskCard.tsx`

**Interfaces:**
- Consumes: `sessionStorage['pendingParse']` (з Task 8), supabase CRUD на `tasks` під RLS.
- Produces: підтверджені задачі в БД зі статусами `today`/`inbox`; `TaskCard` — редагована картка (title, priority, estimate_min, deadline, today-перемикач, delete) — реюзається в Today.

- [ ] **Step 1: TaskCard**

`frontend/components/TaskCard.tsx`:
```tsx
'use client';
import type { Task } from '@/lib/types';

const prioColor = { 1: 'bg-red-100 text-red-700', 2: 'bg-yellow-100 text-yellow-700', 3: 'bg-gray-100 text-gray-600' } as const;
const typeIcon = { task: '✅', meeting: '📅', grocery: '🛒' } as const;

export default function TaskCard({ task, onChange, onDelete }: {
  task: Task;
  onChange: (patch: Partial<Task>) => void;
  onDelete: () => void;
}) {
  return (
    <div className="rounded-xl border bg-white p-3 shadow-sm">
      <div className="flex items-start gap-2">
        <span>{typeIcon[task.type]}</span>
        <input className="flex-1 font-medium outline-none" value={task.title}
          onChange={(e) => onChange({ title: e.target.value })} />
        <button onClick={onDelete} className="text-gray-400">✕</button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <select value={task.priority} onChange={(e) => onChange({ priority: Number(e.target.value) as 1 | 2 | 3 })}
          className={`rounded-full px-2 py-1 ${prioColor[task.priority]}`}>
          <option value={1}>P1</option><option value={2}>P2</option><option value={3}>P3</option>
        </select>
        <label className="rounded-full bg-gray-100 px-2 py-1">
          <input type="number" className="w-12 bg-transparent" value={task.estimate_min}
            onChange={(e) => onChange({ estimate_min: Number(e.target.value) })} /> хв
        </label>
        <input type="datetime-local" className="rounded-full bg-gray-100 px-2 py-1"
          value={task.deadline?.slice(0, 16) ?? ''}
          onChange={(e) => onChange({ deadline: e.target.value ? new Date(e.target.value).toISOString() : null })} />
        <label className="ml-auto flex items-center gap-1">
          <input type="checkbox" checked={task.status === 'today'}
            onChange={(e) => onChange({ status: e.target.checked ? 'today' : 'inbox',
              scheduled_date: e.target.checked ? new Date().toISOString().slice(0, 10) : null })} />
          сьогодні
        </label>
      </div>
      {task.tags.length > 0 && <div className="mt-1 text-xs text-gray-400">#{task.tags.join(' #')}</div>}
    </div>
  );
}
```

- [ ] **Step 2: Inbox-сторінка**

`frontend/app/inbox/page.tsx`:
```tsx
'use client';
import { useEffect, useState } from 'react';
import AuthGate from '@/components/AuthGate';
import TabBar from '@/components/TabBar';
import TaskCard from '@/components/TaskCard';
import { supabase } from '@/lib/supabase';
import type { Task } from '@/lib/types';

interface PendingTask extends Omit<Task, 'id' | 'user_id' | 'dump_id'> { _tmp: string; duplicate_of?: string | null }

export default function Inbox() {
  const [pending, setPending] = useState<PendingTask[]>([]);
  const [dumpId, setDumpId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState<Task[]>([]);

  useEffect(() => {
    const raw = sessionStorage.getItem('pendingParse');
    if (raw) {
      const { dump_id, result } = JSON.parse(raw);
      setDumpId(dump_id);
      setMessage(result.message ?? '');
      setPending(result.tasks.map((t: Record<string, unknown>, i: number) => ({
        ...t, _tmp: String(i),
        status: t.today ? 'today' : 'inbox',
        scheduled_date: t.today ? new Date().toISOString().slice(0, 10) : null,
        kbju: null,
      })));
      sessionStorage.removeItem('pendingParse');
    }
    supabase.from('tasks').select('*').eq('status', 'inbox').order('created_at', { ascending: false })
      .then(({ data }) => setSaved((data as Task[]) ?? []));
  }, []);

  async function confirmAll() {
    const { data: u } = await supabase.auth.getUser();
    const rows = pending.map(({ _tmp, duplicate_of, ...t }) => ({ ...t, user_id: u.user!.id, dump_id: dumpId }));
    const { data } = await supabase.from('tasks').insert(rows).select();
    setSaved((s) => [...((data as Task[]) ?? []), ...s]);
    setPending([]);
  }

  function patchPending(tmp: string, patch: Partial<Task>) {
    setPending((p) => p.map((t) => (t._tmp === tmp ? { ...t, ...patch } : t)));
  }

  async function patchSaved(id: string, patch: Partial<Task>) {
    setSaved((s) => s.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    await supabase.from('tasks').update(patch).eq('id', id);
  }

  return (
    <AuthGate>
      <main className="mx-auto max-w-md space-y-3 p-4 pb-24">
        <h1 className="text-xl font-bold">Inbox</h1>
        {message && <p className="rounded-xl bg-blue-50 p-3 text-sm">{message}</p>}
        {pending.length > 0 && (
          <>
            <p className="text-sm text-gray-500">AI розібрав — перевір і підтверди:</p>
            {pending.map((t) => (
              <div key={t._tmp}>
                {t.duplicate_of && <p className="mb-1 text-xs text-amber-600">⚠️ Схоже на наявну задачу</p>}
                <TaskCard task={t as unknown as Task}
                  onChange={(p) => patchPending(t._tmp, p)}
                  onDelete={() => setPending((x) => x.filter((y) => y._tmp !== t._tmp))} />
              </div>
            ))}
            <button onClick={confirmAll} className="w-full rounded-xl bg-green-600 p-3 font-semibold text-white">
              Підтвердити {pending.length} задач
            </button>
          </>
        )}
        <p className="pt-2 text-sm text-gray-500">Беклог:</p>
        {saved.map((t) => (
          <TaskCard key={t.id} task={t}
            onChange={(p) => patchSaved(t.id, p)}
            onDelete={() => { setSaved((s) => s.filter((x) => x.id !== t.id)); supabase.from('tasks').delete().eq('id', t.id).then(); }} />
        ))}
        {saved.length === 0 && pending.length === 0 && !message && (
          <p className="pt-8 text-center text-gray-400">Порожньо. Кинь дамп на вкладці 🎙</p>
        )}
      </main>
      <TabBar />
    </AuthGate>
  );
}
```

- [ ] **Step 3: Перевірка вручну.** Повний цикл: Capture → дамп із 3+ задач → Inbox показує картки → редагування пріоритету → «Підтвердити» → задачі зʼявляються в Supabase Table Editor зі статусами.

- [ ] **Step 4: Commit**

```powershell
git add -A; git commit -m "feat: inbox review flow with editable task cards"
```

---

# Phase 2 — Core: Plan Today (день 3)

### Task 10: Валідатор плану + промпт плану

**Files:**
- Create: `backend/src/lib/planner.ts`, `backend/test/planner.test.ts`
- Modify: `backend/src/lib/prompts.ts`, `backend/test/prompts.test.ts`

**Interfaces:**
- Consumes: `PlanResult`, `ProfileCtx`.
- Produces: `toMin('HH:MM')` → число хвилин; `findOverlaps(slots)` → пари індексів, що перетинаються; `validatePlan(result)` → `{ ok: boolean; problem?: string }` (сортування + відсутність перетинів); `buildPlanSystem(profile, dateStr, weatherLine)` — промпт планування (weatherLine може бути `''` до Phase 3).

- [ ] **Step 1: Failing tests**

`backend/test/planner.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { toMin, findOverlaps, validatePlan } from '../src/lib/planner.js';

const slot = (start: string, end: string) => ({ task_id: null, kind: 'task' as const, start, end, note: null });

describe('planner', () => {
  it('toMin converts HH:MM', () => expect(toMin('09:30')).toBe(570));
  it('findOverlaps detects overlap', () => {
    expect(findOverlaps([slot('09:00', '10:00'), slot('09:30', '11:00')])).toHaveLength(1);
  });
  it('findOverlaps ok for touching slots', () => {
    expect(findOverlaps([slot('09:00', '10:00'), slot('10:00', '11:00')])).toHaveLength(0);
  });
  it('validatePlan rejects end before start', () => {
    expect(validatePlan({ slots: [slot('10:00', '09:00')], overflow: [], explanation: '' }).ok).toBe(false);
  });
  it('validatePlan accepts clean plan', () => {
    expect(validatePlan({ slots: [slot('09:00', '10:00')], overflow: [], explanation: '' }).ok).toBe(true);
  });
});
```

- [ ] **Step 2: Run** → FAIL.

- [ ] **Step 3: Імплементація**

`backend/src/lib/planner.ts`:
```ts
import type { PlanResult, PlanSlot } from './schemas.js';

export function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function findOverlaps(slots: PlanSlot[]): [number, number][] {
  const out: [number, number][] = [];
  const sorted = slots.map((s, i) => ({ s, i })).sort((a, b) => toMin(a.s.start) - toMin(b.s.start));
  for (let k = 1; k < sorted.length; k++) {
    if (toMin(sorted[k].s.start) < toMin(sorted[k - 1].s.end)) out.push([sorted[k - 1].i, sorted[k].i]);
  }
  return out;
}

export function validatePlan(r: PlanResult): { ok: boolean; problem?: string } {
  for (const s of r.slots) {
    if (toMin(s.end) <= toMin(s.start)) return { ok: false, problem: `slot ${s.start}-${s.end} inverted` };
  }
  if (findOverlaps(r.slots).length) return { ok: false, problem: 'overlapping slots' };
  return { ok: true };
}
```

Додати в `backend/src/lib/prompts.ts`:
```ts
export function buildPlanSystem(p: ProfileCtx, dateStr: string, weatherLine: string): string {
  return `Ти — планувальник дня. Склади реалістичний таймлайн на ${dateStr} українською.
${profileBlock(p)}
${weatherLine}

Правила планування (строго):
- Зустрічі (type=meeting) фіксовані: слот рівно в їхній час (deadline = початок).
- Перед зустрічами з is_important=true — слот kind=buffer 20 хв безпосередньо перед.
- Якщо до зустрічі треба їхати — слот kind=travel на ${p.travel_minutes} хв перед (перед буфером).
- Важкі/пріоритетні задачі — у вікно енергії (${p.energy_window}).
- Робочі задачі тільки в межах робочих годин; особисті — поза ними або в перерви.
- Слоти НЕ перетинаються. Між задачами 5–10 хв паузи не обовʼязкові, але не планувати впритул 4+ год підряд.
- ГОЛОВНЕ — чесність: якщо сумарний час задач перевищує доступний час дня, поклади найменш пріоритетні в overflow з reason українською ("у дні лишилось N год, ця задача P3").
- Обід ~30-60 хв як kind=meal, якщо день робочий.
- task_id у слотах = id задачі з наданого списку; для buffer/travel/meal — null.
- explanation: 1-3 речення — чому план саме такий (що зранку і чому, де ризики).`;
}
```

Додати тест у `backend/test/prompts.test.ts`:
```ts
import { buildPlanSystem } from '../src/lib/prompts.js';
// в кінець describe-файла:
describe('buildPlanSystem', () => {
  it('mentions energy window and honesty rule', () => {
    const s = buildPlanSystem({
      name: 'A', city: 'Kyiv', work_hours: { start: '09:00', end: '18:00' },
      energy_window: 'morning', has_car: true, travel_minutes: 30, rules_text: '',
    }, '2026-07-20', '');
    expect(s).toContain('morning');
    expect(s).toContain('overflow');
  });
});
```

- [ ] **Step 4: Run** `npx vitest run` → PASS (усі).

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: plan validator and plan prompt builder"
```

---

### Task 11: Ендпоінт /api/plan

**Files:**
- Modify: `backend/src/app.ts`

**Interfaces:**
- Consumes: `buildPlanSystem`, `PlanResultSchema`, `validatePlan`, `requireUser`.
- Produces: `POST /api/plan` body `{ date: 'YYYY-MM-DD' }` → рядок `plans` (новий version = max+1): `{ id, date, version, slots, overflow, explanation, weather_snapshot }`.

- [ ] **Step 1: Імплементація** — додати в `backend/src/app.ts`:

```ts
import { buildPlanSystem } from './lib/prompts.js';
import { PlanResultSchema } from './lib/schemas.js';
import { validatePlan } from './lib/planner.js';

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

  const system = buildPlanSystem(profile, date, '');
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
    .insert({ user_id: userId, date, version, slots: result.slots, overflow: result.overflow, explanation: result.explanation })
    .select().single();
  return c.json(plan);
});
```

- [ ] **Step 2: Перевірка вручну.** Маючи 4–5 задач на сьогодні (одна meeting з часом, сумарно > робочого дня): `POST /api/plan {"date":"<сьогодні>"}` → слоти без перетинів, meeting у свій час, buffer перед important, overflow непорожній із reason.

- [ ] **Step 3: Commit**

```powershell
git add -A; git commit -m "feat: /api/plan endpoint with validation retry and plan versioning"
```

---

### Task 12: Фронт — Today (таймлайн, чек, перенос)

**Files:**
- Create: `frontend/app/today/page.tsx`, `frontend/components/Timeline.tsx`

**Interfaces:**
- Consumes: `/api/plan`, supabase `plans` (останній version на дату), `tasks` CRUD.
- Produces: екран Today: кнопка «Сплануй мій день ✨», таймлайн, чек задач, секція «Не влізло», банер переносу невиконаного, блок explanation.

- [ ] **Step 1: Timeline**

`frontend/components/Timeline.tsx`:
```tsx
'use client';
import type { Plan, Task } from '@/lib/types';

const kindStyle = {
  task: 'border-blue-300 bg-blue-50',
  buffer: 'border-amber-200 bg-amber-50',
  travel: 'border-purple-200 bg-purple-50',
  meal: 'border-green-200 bg-green-50',
} as const;
const kindLabel = { buffer: '⏳ Буфер', travel: '🚗 Дорога', meal: '🍽 Їжа' } as const;

export default function Timeline({ plan, tasks, onToggleDone }: {
  plan: Plan; tasks: Record<string, Task>;
  onToggleDone: (taskId: string, done: boolean) => void;
}) {
  return (
    <div className="space-y-2">
      {plan.slots.map((s, i) => {
        const t = s.task_id ? tasks[s.task_id] : null;
        const done = t?.status === 'done';
        return (
          <div key={i} className={`flex items-center gap-3 rounded-xl border p-3 ${kindStyle[s.kind]} ${done ? 'opacity-50' : ''}`}>
            <div className="w-20 shrink-0 text-sm font-mono text-gray-600">{s.start}–{s.end}</div>
            <div className="flex-1">
              <p className={`font-medium ${done ? 'line-through' : ''}`}>
                {t ? t.title : kindLabel[s.kind as keyof typeof kindLabel] ?? s.kind}
              </p>
              {s.note && <p className="text-xs text-gray-500">{s.note}</p>}
            </div>
            {t && (
              <input type="checkbox" checked={done} className="h-6 w-6"
                onChange={(e) => onToggleDone(t.id, e.target.checked)} />
            )}
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Today-сторінка**

`frontend/app/today/page.tsx`:
```tsx
'use client';
import { useCallback, useEffect, useState } from 'react';
import AuthGate from '@/components/AuthGate';
import TabBar from '@/components/TabBar';
import Timeline from '@/components/Timeline';
import { api } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import type { Plan, Task } from '@/lib/types';

const todayStr = () => new Date().toISOString().slice(0, 10);

export default function Today() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [tasks, setTasks] = useState<Record<string, Task>>({});
  const [stale, setStale] = useState<Task[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const date = todayStr();
    const [{ data: plans }, { data: ts }, { data: old }] = await Promise.all([
      supabase.from('plans').select('*').eq('date', date).order('version', { ascending: false }).limit(1),
      supabase.from('tasks').select('*').eq('scheduled_date', date),
      supabase.from('tasks').select('*').eq('status', 'today').lt('scheduled_date', date),
    ]);
    setPlan((plans?.[0] as Plan) ?? null);
    setTasks(Object.fromEntries(((ts as Task[]) ?? []).map((t) => [t.id, t])));
    setStale((old as Task[]) ?? []);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function makePlan() {
    setBusy(true); setErr('');
    try { await api<Plan>('/api/plan', { method: 'POST', body: JSON.stringify({ date: todayStr() }) }); await load(); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Помилка'); }
    finally { setBusy(false); }
  }

  async function toggleDone(id: string, done: boolean) {
    setTasks((m) => ({ ...m, [id]: { ...m[id], status: done ? 'done' : 'today' } }));
    await supabase.from('tasks').update({ status: done ? 'done' : 'today' }).eq('id', id);
  }

  async function pullStale() {
    await supabase.from('tasks').update({ scheduled_date: todayStr() })
      .eq('status', 'today').lt('scheduled_date', todayStr());
    await load();
  }

  return (
    <AuthGate>
      <main className="mx-auto max-w-md space-y-3 p-4 pb-24">
        <h1 className="text-xl font-bold">Сьогодні</h1>
        {stale.length > 0 && (
          <div className="rounded-xl bg-amber-50 p-3 text-sm">
            З минулих днів лишилось {stale.length} невиконаних.
            <button onClick={pullStale} className="ml-2 font-semibold text-amber-700 underline">Перенести на сьогодні</button>
          </div>
        )}
        <button onClick={makePlan} disabled={busy}
          className="w-full rounded-xl bg-blue-600 p-4 font-semibold text-white disabled:opacity-40">
          {busy ? 'AI планує…' : plan ? 'Перескласти план ✨' : 'Сплануй мій день ✨'}
        </button>
        {err && <p className="text-sm text-red-600">{err}</p>}
        {plan && (
          <>
            {plan.explanation && <p className="rounded-xl bg-blue-50 p-3 text-sm">{plan.explanation}</p>}
            <Timeline plan={plan} tasks={tasks} onToggleDone={toggleDone} />
            {plan.overflow.length > 0 && (
              <div className="rounded-xl border border-dashed p-3">
                <p className="mb-1 text-sm font-semibold text-gray-500">Не влізло сьогодні:</p>
                {plan.overflow.map((o) => (
                  <p key={o.task_id} className="text-sm text-gray-600">
                    • {tasks[o.task_id]?.title ?? '—'} <span className="text-gray-400">({o.reason})</span>
                  </p>
                ))}
              </div>
            )}
          </>
        )}
        {!plan && <p className="pt-8 text-center text-gray-400">Плану ще немає — натисни кнопку ✨</p>}
      </main>
      <TabBar />
    </AuthGate>
  );
}
```

- [ ] **Step 3: Перевірка вручну — наскрізний core-сценарій:** дамп → Inbox → підтвердити → Today → «Сплануй мій день» → таймлайн з буфером перед важливою зустріччю, чек задачі, overflow видимий. **Це критерій готовності core.**

- [ ] **Step 4: Commit**

```powershell
git add -A; git commit -m "feat: today screen with AI-planned timeline, done-check, stale rollover"
```

---

### Task 13: Фронт — Settings (профіль)

**Files:**
- Create: `frontend/app/settings/page.tsx`

**Interfaces:**
- Consumes: supabase `profiles` CRUD.
- Produces: форма профілю (name, city, work_hours, energy_window, has_car, travel_minutes, rules_text), кнопка «Вийти». (Telegram-звʼязка і delete-data додаються тут у Phases 4–5.)

- [ ] **Step 1: Сторінка**

`frontend/app/settings/page.tsx`:
```tsx
'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthGate from '@/components/AuthGate';
import TabBar from '@/components/TabBar';
import { supabase } from '@/lib/supabase';

interface Profile {
  user_id: string; name: string; city: string;
  work_hours: { start: string; end: string };
  energy_window: string; has_car: boolean; travel_minutes: number; rules_text: string;
  telegram_chat_id: number | null; telegram_link_code: string | null;
}

export default function Settings() {
  const [p, setP] = useState<Profile | null>(null);
  const [savedAt, setSavedAt] = useState('');
  const router = useRouter();

  useEffect(() => {
    supabase.from('profiles').select('*').single().then(({ data }) => setP(data as Profile));
  }, []);

  async function save() {
    if (!p) return;
    await supabase.from('profiles').update({
      name: p.name, city: p.city, work_hours: p.work_hours, energy_window: p.energy_window,
      has_car: p.has_car, travel_minutes: p.travel_minutes, rules_text: p.rules_text,
    }).eq('user_id', p.user_id);
    setSavedAt(new Date().toLocaleTimeString());
  }

  if (!p) return <AuthGate><div className="p-8 text-center text-gray-400">…</div></AuthGate>;
  return (
    <AuthGate>
      <main className="mx-auto max-w-md space-y-3 p-4 pb-24">
        <h1 className="text-xl font-bold">Профіль</h1>
        <label className="block text-sm">Імʼя
          <input className="mt-1 w-full rounded border p-2" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></label>
        <label className="block text-sm">Місто (для погоди)
          <input className="mt-1 w-full rounded border p-2" value={p.city} onChange={(e) => setP({ ...p, city: e.target.value })} /></label>
        <div className="flex gap-2">
          <label className="block flex-1 text-sm">Початок роботи
            <input type="time" className="mt-1 w-full rounded border p-2" value={p.work_hours.start}
              onChange={(e) => setP({ ...p, work_hours: { ...p.work_hours, start: e.target.value } })} /></label>
          <label className="block flex-1 text-sm">Кінець
            <input type="time" className="mt-1 w-full rounded border p-2" value={p.work_hours.end}
              onChange={(e) => setP({ ...p, work_hours: { ...p.work_hours, end: e.target.value } })} /></label>
        </div>
        <label className="block text-sm">Пік енергії
          <select className="mt-1 w-full rounded border p-2" value={p.energy_window}
            onChange={(e) => setP({ ...p, energy_window: e.target.value })}>
            <option value="morning">Ранок</option><option value="afternoon">День</option><option value="evening">Вечір</option>
          </select></label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={p.has_car} onChange={(e) => setP({ ...p, has_car: e.target.checked })} /> Маю авто
        </label>
        <label className="block text-sm">Час на дорогу, хв
          <input type="number" className="mt-1 w-full rounded border p-2" value={p.travel_minutes}
            onChange={(e) => setP({ ...p, travel_minutes: Number(e.target.value) })} /></label>
        <label className="block text-sm">Мої правила для AI
          <textarea rows={3} className="mt-1 w-full rounded border p-2" value={p.rules_text}
            placeholder="Напр.: якщо корпоратив — без авто; спорт не пізніше 20:00"
            onChange={(e) => setP({ ...p, rules_text: e.target.value })} /></label>
        <button onClick={save} className="w-full rounded-xl bg-blue-600 p-3 font-semibold text-white">Зберегти</button>
        {savedAt && <p className="text-center text-xs text-green-600">Збережено {savedAt}</p>}
        <button onClick={async () => { await supabase.auth.signOut(); router.replace('/login'); }}
          className="w-full rounded-xl border p-3 text-gray-500">Вийти</button>
      </main>
      <TabBar />
    </AuthGate>
  );
}
```

- [ ] **Step 2: Перевірка вручну.** Змінити правило в rules_text («ніяких дзвінків до 10:00») → перескласти план → AI враховує.

- [ ] **Step 3: Commit**

```powershell
git add -A; git commit -m "feat: settings screen with AI-feeding profile"
```

---

# Phase 3 — P1: Погода + Replan + ручне редагування (день 4)

### Task 14: Weather-клієнт + погода в плані

**Files:**
- Create: `backend/src/lib/weather.ts`, `backend/test/weather.test.ts`
- Modify: `backend/src/app.ts` (роут /api/plan)

**Interfaces:**
- Produces: `getForecast(city)` → `{ city, hours: { hour: number; temp: number; precipProb: number }[] }` (Open-Meteo: geocoding → hourly precipitation_probability + temperature на сьогодні); `weatherLine(forecast)` → рядок для промпту; `rainHours(forecast, threshold=50)` → числа годин з дощем.

- [ ] **Step 1: Failing test**

`backend/test/weather.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { weatherLine, rainHours } from '../src/lib/weather.js';

const fc = {
  city: 'Kyiv',
  hours: [
    { hour: 10, temp: 22, precipProb: 10 },
    { hour: 18, temp: 19, precipProb: 80 },
  ],
};

describe('weather', () => {
  it('rainHours returns hours above threshold', () => expect(rainHours(fc)).toEqual([18]));
  it('weatherLine mentions rain window', () => {
    expect(weatherLine(fc)).toContain('18');
    expect(weatherLine(fc)).toContain('дощ');
  });
});
```

- [ ] **Step 2: Run** → FAIL.

- [ ] **Step 3: Імплементація**

`backend/src/lib/weather.ts`:
```ts
export interface Forecast {
  city: string;
  hours: { hour: number; temp: number; precipProb: number }[];
}

export async function getForecast(city: string): Promise<Forecast | null> {
  try {
    const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`)
      .then((r) => r.json());
    const loc = geo.results?.[0];
    if (!loc) return null;
    const wx = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}` +
      `&hourly=temperature_2m,precipitation_probability&forecast_days=1&timezone=auto`,
    ).then((r) => r.json());
    const hours = (wx.hourly.time as string[]).map((t: string, i: number) => ({
      hour: Number(t.slice(11, 13)),
      temp: wx.hourly.temperature_2m[i] as number,
      precipProb: wx.hourly.precipitation_probability[i] as number,
    }));
    return { city, hours };
  } catch {
    return null; // погода недоступна — план працює без неї
  }
}

export function rainHours(fc: Forecast, threshold = 50): number[] {
  return fc.hours.filter((h) => h.precipProb >= threshold).map((h) => h.hour);
}

export function weatherLine(fc: Forecast | null): string {
  if (!fc) return '';
  const rain = rainHours(fc);
  const temps = fc.hours.map((h) => h.temp);
  const base = `Погода в ${fc.city}: ${Math.min(...temps)}–${Math.max(...temps)}°C.`;
  if (!rain.length) return `${base} Опадів не очікується.`;
  return `${base} Імовірний дощ о годинах: ${rain.join(', ')}. Задачі просто неба (is_outdoor) плануй ПОЗА цими годинами; якщо неможливо — попередь у note слоту.`;
}
```

У роуті `/api/plan` (Task 11) замінити `buildPlanSystem(profile, date, '')`:
```ts
import { getForecast, weatherLine } from './lib/weather.js';
// ...
const forecast = await getForecast(profile.city);
const system = buildPlanSystem(profile, date, weatherLine(forecast));
// і при insert плану додати: weather_snapshot: forecast
```

- [ ] **Step 4: Run** `npx vitest run` → PASS. Ручна перевірка: задача «прогулянка в парку» (is_outdoor) у день з дощем → слот поза дощем або note-попередження.

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: open-meteo forecast wired into day planning"
```

---

### Task 15: /api/replan + UI перепланування

**Files:**
- Modify: `backend/src/lib/prompts.ts`, `backend/src/app.ts`, `frontend/app/today/page.tsx`

**Interfaces:**
- Produces: `buildReplanSystem(profile, dateStr, weatherLine)`; `POST /api/replan` body `{ date, constraint }` → новий рядок plans (version+1) + `changes: string[]` у відповіді; на Today — поле «Перепланувати» (текст + RecordButton) і список changes.

- [ ] **Step 1: Промпт** — додати в `backend/src/lib/prompts.ts`:

```ts
export function buildReplanSystem(p: ProfileCtx, dateStr: string, weather: string): string {
  return `Ти — планувальник дня. Користувач має план на ${dateStr}, але обставини змінились.
Перебудуй план з урахуванням нового обмеження користувача. Виконані задачі (done) не чіпай — залиш їхні слоти як були.
${profileBlock(p)}
${weather}
Правила ті самі: зустрічі фіксовані, буфери перед важливими, без перетинів, чесний overflow.
Додатково поверни changes: список коротких рядків українською — що саме змінилось відносно старого плану.`;
}
```

- [ ] **Step 2: Роут** — у `backend/src/app.ts`:

```ts
import { ReplanResultSchema } from './lib/schemas.js';
import { buildReplanSystem } from './lib/prompts.js';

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
```

- [ ] **Step 3: UI** — у `frontend/app/today/page.tsx` додати стан і блок під кнопкою плану:

```tsx
// імпорт: import RecordButton from '@/components/RecordButton';
const [constraint, setConstraint] = useState('');
const [changes, setChanges] = useState<string[]>([]);

async function replan() {
  setBusy(true); setErr('');
  try {
    const res = await api<Plan & { changes: string[] }>('/api/replan', {
      method: 'POST', body: JSON.stringify({ date: todayStr(), constraint }),
    });
    setChanges(res.changes); setConstraint(''); await load();
  } catch (e) { setErr(e instanceof Error ? e.message : 'Помилка'); }
  finally { setBusy(false); }
}

// JSX після Timeline (тільки коли plan існує):
<div className="rounded-xl border p-3">
  <p className="mb-2 text-sm font-semibold">Щось змінилось?</p>
  <div className="flex items-center gap-2">
    <input className="flex-1 rounded border p-2 text-sm" value={constraint}
      placeholder="Напр.: зустрічі 14–16, без важкого"
      onChange={(e) => setConstraint(e.target.value)} />
    <RecordButton onText={(t) => setConstraint((c) => (c ? c + ' ' : '') + t)} />
  </div>
  <button onClick={replan} disabled={busy || !constraint.trim()}
    className="mt-2 w-full rounded-lg bg-gray-800 p-2 text-sm font-semibold text-white disabled:opacity-40">
    Перепланувати 🔁
  </button>
  {changes.length > 0 && (
    <ul className="mt-2 space-y-1 text-sm text-green-700">
      {changes.map((ch, i) => <li key={i}>• {ch}</li>)}
    </ul>
  )}
</div>
```

- [ ] **Step 4: Перевірка вручну.** План існує → «у мене зустрічі 14–16» → новий план обходить 14–16, changes показані.

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: constraint-based replanning with change diff"
```

---

### Task 16: Ручне редагування часу задачі

**Files:**
- Modify: `frontend/components/Timeline.tsx`, `frontend/app/today/page.tsx`

**Interfaces:**
- Produces: тап на слот задачі відкриває інлайн-форму (start, end) → оновлює слот у `plans.slots` (update останнього version через supabase) без виклику AI.

- [ ] **Step 1: Імплементація.** У `Timeline.tsx` додати проп `onEditSlot: (index: number, start: string, end: string) => void` і локальний стан `editing: number | null`; по кліку на час слота — два `<input type="time">` + кнопка «OK», що викликає `onEditSlot(i, start, end)`. У `today/page.tsx`:

```tsx
async function editSlot(i: number, start: string, end: string) {
  if (!plan) return;
  const slots = plan.slots.map((s, k) => (k === i ? { ...s, start, end } : s));
  setPlan({ ...plan, slots });
  await supabase.from('plans').update({ slots }).eq('id', plan.id);
}
// <Timeline ... onEditSlot={editSlot} />
```

Повний код зміни Timeline (замінити рядок з часом):
```tsx
// стан: const [editing, setEditing] = useState<number | null>(null);
//        const [range, setRange] = useState<{ start: string; end: string }>({ start: '', end: '' });
{editing === i ? (
  <span className="flex w-40 shrink-0 items-center gap-1 text-xs">
    <input type="time" value={range.start} onChange={(e) => setRange({ ...range, start: e.target.value })} className="rounded border p-1" />
    <input type="time" value={range.end} onChange={(e) => setRange({ ...range, end: e.target.value })} className="rounded border p-1" />
    <button className="font-bold text-blue-600" onClick={() => { onEditSlot(i, range.start, range.end); setEditing(null); }}>OK</button>
  </span>
) : (
  <button className="w-20 shrink-0 text-left font-mono text-sm text-gray-600"
    onClick={() => { setEditing(i); setRange({ start: s.start, end: s.end }); }}>
    {s.start}–{s.end}
  </button>
)}
```

- [ ] **Step 2: Перевірка вручну.** Тап на час → зміна → зберігається після перезавантаження сторінки.

- [ ] **Step 3: Commit**

```powershell
git add -A; git commit -m "feat: manual slot time editing on timeline"
```

---

# Phase 4 — P2: Telegram (день 5)

### Task 17: Telegram — бот, звʼязка, capture

**Files:**
- Create: `backend/src/lib/telegram.ts`
- Modify: `backend/src/app.ts`, `frontend/app/settings/page.tsx`

**Interfaces:**
- Produces: `sendTelegram(chatId, text)`; `POST /api/telegram/webhook` (перевіряє header `X-Telegram-Bot-Api-Secret-Token`): текст = 6-значний код → звʼязка профілю; інший текст → parse з `insert:true` → відповідь списком створених задач. У Settings — блок «Підключити Telegram» (генерує код, пише в `profiles.telegram_link_code`).

- [ ] **Step 1: Хелпер**

`backend/src/lib/telegram.ts`:
```ts
export async function sendTelegram(chatId: number, text: string): Promise<void> {
  await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
  });
}
```

- [ ] **Step 2: Webhook** — у `backend/src/app.ts` (service role, бо запит не від користувача):

```ts
import { adminClient } from './lib/supabase.js';
import { sendTelegram } from './lib/telegram.js';

app.post('/api/telegram/webhook', async (c) => {
  if (c.req.header('X-Telegram-Bot-Api-Secret-Token') !== process.env.TELEGRAM_WEBHOOK_SECRET)
    return c.json({ ok: false }, 401);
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

  // capture: parse + insert від імені юзера (service role)
  const userId = linked.user_id as string;
  const { data: existing } = await db.from('tasks').select('id,title').eq('user_id', userId).in('status', ['inbox', 'today']).limit(50);
  const { data: dump } = await db.from('dumps').insert({ user_id: userId, raw_text: text, source: 'telegram' }).select().single();
  const system = buildParseSystem(linked, existing ?? [], new Date().toISOString());
  try {
    const result = await parseWithSchema(MODELS.parse, system, text, ParseResultSchema, 'parse_result');
    await db.from('dumps').update({ status: 'parsed' }).eq('id', dump!.id);
    const fresh = result.tasks.filter((t) => !t.duplicate_of);
    if (fresh.length) {
      await db.from('tasks').insert(fresh.map((t) => ({
        user_id: userId, dump_id: dump!.id, title: t.title, type: t.type, priority: t.priority,
        estimate_min: t.estimate_min, deadline: t.deadline, tags: t.tags,
        is_outdoor: t.is_outdoor, is_important: t.is_important, bring_items: t.bring_items,
        status: t.today ? 'today' : 'inbox',
        scheduled_date: t.today ? new Date().toISOString().slice(0, 10) : null,
      })));
      await sendTelegram(chatId, `📥 Додав:\n${fresh.map((t) => `• ${t.title} (P${t.priority}, ${t.estimate_min} хв)`).join('\n')}`);
    } else {
      await sendTelegram(chatId, result.message ?? 'Не знайшов задач у повідомленні 🤔');
    }
  } catch {
    await db.from('dumps').update({ status: 'failed' }).eq('id', dump!.id);
    await sendTelegram(chatId, 'Щось пішло не так, спробуй ще раз.');
  }
  return c.json({ ok: true });
});
```

- [ ] **Step 3: Settings-блок** — у `frontend/app/settings/page.tsx` перед кнопкою «Вийти»:

```tsx
<div className="rounded-xl border p-3">
  <p className="mb-1 text-sm font-semibold">Telegram</p>
  {p.telegram_chat_id ? (
    <p className="text-sm text-green-600">✅ Підключено</p>
  ) : p.telegram_link_code ? (
    <p className="text-sm">Надішли боту <b>@ІМʼЯ_БОТА</b> код: <b className="text-lg">{p.telegram_link_code}</b></p>
  ) : (
    <button className="rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-white"
      onClick={async () => {
        const code = String(Math.floor(100000 + Math.random() * 900000));
        await supabase.from('profiles').update({ telegram_link_code: code }).eq('user_id', p.user_id);
        setP({ ...p, telegram_link_code: code });
      }}>
      Підключити Telegram
    </button>
  )}
</div>
```

- [ ] **Step 4: Створити бота і webhook.** У @BotFather → `/newbot` → токен у env бекенда (`TELEGRAM_BOT_TOKEN`), вигадати `TELEGRAM_WEBHOOK_SECRET`, редеплой бекенда, потім:

```powershell
curl "https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://<backend>.vercel.app/api/telegram/webhook&secret_token=<SECRET>"
```
Expected: `{"ok":true}`. Перевірка: код із Settings → боту → «✅ Звʼязано»; «купити хліб і помити машину» → бот відповідає списком, задачі в Inbox.

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: telegram bot linking and capture-to-inbox"
```

---

### Task 18: Проактивні пуші + pg_cron

**Files:**
- Create: `backend/src/lib/cron.ts`, `backend/test/cron.test.ts`, `supabase/migrations/002_pg_cron.sql`
- Modify: `backend/src/app.ts`

**Interfaces:**
- Consumes: `adminClient`, `sendTelegram`, `getForecast`, `rainHours`, `findOverlaps`, `toMin`.
- Produces: чисті функції `dedupKey(userId, date, kind, ref)`; `dueLeaveSlots(slots, nowMin)` — travel/buffer-слоти або meeting-слоти, чий `start - 5 ≤ now < start + 10`; `dueBringTasks(tasks, slots, nowMin)` — задачі з bring_items за 60 хв до слота; `runCron()` — обходить усіх користувачів із `telegram_chat_id`, шле leave/conflict/weather/bring з дедуплікацією через insert у `notifications` (unique dedup_key, конфлікт = уже надіслано); `POST /internal/cron` з header `x-cron-secret`.

- [ ] **Step 1: Failing tests**

`backend/test/cron.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { dedupKey, dueLeaveSlots, dueBringTasks } from '../src/lib/cron.js';

const slot = (kind: 'task' | 'travel' | 'buffer', start: string, task_id: string | null = null) =>
  ({ task_id, kind, start, end: '23:59', note: null } as const);

describe('cron helpers', () => {
  it('dedupKey is stable', () => {
    expect(dedupKey('u1', '2026-07-20', 'leave', 't1')).toBe('u1:2026-07-20:leave:t1');
  });
  it('dueLeaveSlots fires within window', () => {
    const slots = [slot('travel', '15:40')];
    expect(dueLeaveSlots(slots as never, 15 * 60 + 40)).toHaveLength(1);
    expect(dueLeaveSlots(slots as never, 15 * 60 + 20)).toHaveLength(0);
  });
  it('dueBringTasks fires 60 min before task slot', () => {
    const tasks = [{ id: 't1', title: 'Зустріч', bring_items: ['документи'] }];
    const slots = [slot('task', '16:00', 't1')];
    expect(dueBringTasks(tasks as never, slots as never, 15 * 60 + 10)).toHaveLength(1);
    expect(dueBringTasks(tasks as never, slots as never, 13 * 60)).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run** → FAIL.

- [ ] **Step 3: Імплементація**

`backend/src/lib/cron.ts`:
```ts
import { adminClient } from './supabase.js';
import { sendTelegram } from './telegram.js';
import { getForecast, rainHours } from './weather.js';
import { findOverlaps, toMin } from './planner.js';
import type { PlanSlot } from './schemas.js';

export function dedupKey(userId: string, date: string, kind: string, ref: string): string {
  return `${userId}:${date}:${kind}:${ref}`;
}

export function dueLeaveSlots(slots: PlanSlot[], nowMin: number): PlanSlot[] {
  return slots.filter((s) =>
    (s.kind === 'travel' || s.kind === 'buffer') &&
    nowMin >= toMin(s.start) - 5 && nowMin < toMin(s.start) + 10);
}

export function dueBringTasks(
  tasks: { id: string; title: string; bring_items: string[] }[],
  slots: PlanSlot[], nowMin: number,
): { id: string; title: string; bring_items: string[] }[] {
  return tasks.filter((t) => {
    if (!t.bring_items.length) return false;
    const s = slots.find((x) => x.task_id === t.id);
    if (!s) return false;
    const diff = toMin(s.start) - nowMin;
    return diff > 0 && diff <= 60;
  });
}

async function notifyOnce(
  db: ReturnType<typeof adminClient>, userId: string, chatId: number,
  kind: 'leave' | 'conflict' | 'weather' | 'bring', key: string, text: string,
): Promise<void> {
  const { error } = await db.from('notifications')
    .insert({ user_id: userId, kind, dedup_key: key, payload: { text } });
  if (!error) await sendTelegram(chatId, text); // error = duplicate → вже слали
}

export async function runCron(): Promise<{ users: number }> {
  const db = adminClient();
  const date = new Date().toISOString().slice(0, 10);
  const { data: users } = await db.from('profiles').select('*').not('telegram_chat_id', 'is', null);
  for (const u of users ?? []) {
    const { data: plans } = await db.from('plans').select('*').eq('user_id', u.user_id)
      .eq('date', date).order('version', { ascending: false }).limit(1);
    const plan = plans?.[0];
    if (!plan) continue;
    const { data: tasks } = await db.from('tasks').select('*').eq('user_id', u.user_id).eq('scheduled_date', date);
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const slots = plan.slots as PlanSlot[];
    const byId = new Map((tasks ?? []).map((t) => [t.id, t]));

    for (const s of dueLeaveSlots(slots, nowMin)) {
      const next = slots.find((x) => toMin(x.start) >= toMin(s.end) && x.task_id);
      const target = next ? byId.get(next.task_id!)?.title ?? 'подію' : 'подію';
      await notifyOnce(db, u.user_id, u.telegram_chat_id, 'leave',
        dedupKey(u.user_id, date, 'leave', s.start),
        `🚗 ${s.start} — час ${s.kind === 'travel' ? 'виїжджати' : 'готуватись'}: далі «${target}».`);
    }

    for (const [a, b] of findOverlaps(slots)) {
      await notifyOnce(db, u.user_id, u.telegram_chat_id, 'conflict',
        dedupKey(u.user_id, date, 'conflict', `${slots[a].start}-${slots[b].start}`),
        `⚠️ Конфлікт у плані: слоти ${slots[a].start} і ${slots[b].start} перетинаються. Відкрий додаток і переплануй.`);
    }

    for (const t of dueBringTasks(tasks ?? [], slots, nowMin)) {
      await notifyOnce(db, u.user_id, u.telegram_chat_id, 'bring',
        dedupKey(u.user_id, date, 'bring', t.id),
        `🎒 Перед «${t.title}» не забудь: ${t.bring_items.join(', ')}.`);
    }

    const outdoor = (tasks ?? []).filter((t) => t.is_outdoor && t.status !== 'done');
    if (outdoor.length) {
      const fc = await getForecast(u.city);
      if (fc) {
        const rain = new Set(rainHours(fc));
        for (const t of outdoor) {
          const s = slots.find((x) => x.task_id === t.id);
          if (!s) continue;
          const hrs = [];
          for (let h = Math.floor(toMin(s.start) / 60); h <= Math.floor(toMin(s.end) / 60); h++) hrs.push(h);
          if (hrs.some((h) => rain.has(h))) {
            await notifyOnce(db, u.user_id, u.telegram_chat_id, 'weather',
              dedupKey(u.user_id, date, 'weather', t.id),
              `🌧 На час «${t.title}» (${s.start}) обіцяють дощ. Переплануй у додатку, якщо критично.`);
          }
        }
      }
    }
  }
  return { users: users?.length ?? 0 };
}
```

Роут у `backend/src/app.ts`:
```ts
import { runCron } from './lib/cron.js';

app.post('/internal/cron', async (c) => {
  if (c.req.header('x-cron-secret') !== process.env.CRON_SECRET) return c.json({ ok: false }, 401);
  const r = await runCron();
  return c.json({ ok: true, ...r });
});
```

- [ ] **Step 4: Run** `npx vitest run` → PASS.

- [ ] **Step 5: pg_cron**

`supabase/migrations/002_pg_cron.sql` (значення `<BACKEND_URL>` і `<CRON_SECRET>` підставити при застосуванні):
```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'braindump-pushes',
  '*/10 * * * *',
  $$
  select net.http_post(
    url := '<BACKEND_URL>/internal/cron',
    headers := '{"x-cron-secret": "<CRON_SECRET>", "Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
```
Застосувати через SQL Editor. Перевірка: план із travel-слотом через ~10 хв → пуш приходить у Telegram; повторний cron-тік НЕ дублює пуш.

- [ ] **Step 6: Commit**

```powershell
git add -A; git commit -m "feat: proactive telegram pushes (leave/conflict/bring/weather) via pg_cron"
```

---

# Phase 5 — P3: Grocery + приватність + демо (дні 6–7)

### Task 19: Grocery — чеклист + КБЖУ

**Files:**
- Create: `frontend/components/GroceryChecklist.tsx`
- Modify: `backend/src/lib/prompts.ts`, `backend/src/app.ts`, `frontend/components/TaskCard.tsx`

**Interfaces:**
- Produces: `buildGrocerySystem()`; `POST /api/grocery` body `{ task_id }` → генерує items у `task_items`, пише `kbju` у tasks, повертає `{ items, kbju, tip }`; `GroceryChecklist` — чеклист із чекбоксами `is_bought` + КБЖУ-рядок + tip; у TaskCard для type=grocery — кнопка «🛒 Скласти список» і розгорнутий чеклист.

- [ ] **Step 1: Промпт** — у `backend/src/lib/prompts.ts`:

```ts
export function buildGrocerySystem(): string {
  return `Ти — кулінарний помічник. Користувач назвав страву або список покупок українською.
Поверни:
- items: інгредієнти/товари з кількостями (qty — рядок типу "500 г", "2 шт", "1 пучок") на 2 порції, якщо це страва; якщо це просто список покупок — самі товари.
- kbju: оцінка на 1 порцію страви (kcal, protein_g, fat_g, carbs_g); для простого списку — сумарна прикидка основних продуктів.
- tip: одна коротка порада (здоровіша заміна, лайфхак приготування або зауваження по КБЖУ).`;
}
```

- [ ] **Step 2: Роут** — у `backend/src/app.ts`:

```ts
import { GroceryResultSchema } from './lib/schemas.js';
import { buildGrocerySystem } from './lib/prompts.js';

app.post('/api/grocery', requireUser, async (c) => {
  const { task_id } = await c.req.json<{ task_id: string }>();
  const supa = c.get('supa');
  const userId = c.get('userId');
  const { data: task } = await supa.from('tasks').select('*').eq('id', task_id).single();
  if (!task) return c.json({ error: 'task not found' }, 404);

  const result = await parseWithSchema(MODELS.grocery, buildGrocerySystem(), task.title, GroceryResultSchema, 'grocery_result');

  await supa.from('task_items').delete().eq('task_id', task_id);
  await supa.from('task_items').insert(result.items.map((i) => ({
    task_id, user_id: userId, name: i.name, qty: i.qty,
  })));
  await supa.from('tasks').update({ kbju: result.kbju }).eq('id', task_id);
  return c.json(result);
});
```

- [ ] **Step 3: UI**

`frontend/components/GroceryChecklist.tsx`:
```tsx
'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { api } from '@/lib/api';
import type { Task } from '@/lib/types';

interface Item { id: string; name: string; qty: string; is_bought: boolean }

export default function GroceryChecklist({ task }: { task: Task }) {
  const [items, setItems] = useState<Item[]>([]);
  const [tip, setTip] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.from('task_items').select('*').eq('task_id', task.id)
      .then(({ data }) => setItems((data as Item[]) ?? []));
  }, [task.id]);

  async function generate() {
    setBusy(true);
    try {
      const r = await api<{ tip: string }>('/api/grocery', { method: 'POST', body: JSON.stringify({ task_id: task.id }) });
      setTip(r.tip);
      const { data } = await supabase.from('task_items').select('*').eq('task_id', task.id);
      setItems((data as Item[]) ?? []);
    } finally { setBusy(false); }
  }

  async function toggle(it: Item) {
    setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, is_bought: !x.is_bought } : x)));
    await supabase.from('task_items').update({ is_bought: !it.is_bought }).eq('id', it.id);
  }

  return (
    <div className="mt-2 border-t pt-2">
      {items.length === 0 ? (
        <button onClick={generate} disabled={busy}
          className="w-full rounded-lg bg-green-600 p-2 text-sm font-semibold text-white disabled:opacity-40">
          {busy ? 'AI складає…' : '🛒 Скласти список'}
        </button>
      ) : (
        <>
          {items.map((it) => (
            <label key={it.id} className="flex items-center gap-2 py-1 text-sm">
              <input type="checkbox" checked={it.is_bought} onChange={() => toggle(it)} />
              <span className={it.is_bought ? 'text-gray-400 line-through' : ''}>{it.name} — {it.qty}</span>
            </label>
          ))}
          {task.kbju && (
            <p className="mt-1 text-xs text-gray-500">
              КБЖУ/порція: {task.kbju.kcal} ккал · Б {task.kbju.protein_g} · Ж {task.kbju.fat_g} · В {task.kbju.carbs_g}
            </p>
          )}
          {tip && <p className="mt-1 text-xs text-emerald-700">💡 {tip}</p>}
        </>
      )}
    </div>
  );
}
```

У `TaskCard.tsx` в кінці картки:
```tsx
// імпорт: import GroceryChecklist from './GroceryChecklist';
{task.type === 'grocery' && task.id && <GroceryChecklist task={task} />}
```

- [ ] **Step 4: Перевірка вручну.** Дамп «на вечерю лазанья, треба закупитись» → grocery-задача → «Скласти список» → інгредієнти з кількостями, КБЖУ, порада; чекбокси зберігаються.

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: grocery checklist with KBJU estimate and tip"
```

---

### Task 20: Приватність — privacy page + видалення даних

**Files:**
- Create: `frontend/app/privacy/page.tsx`
- Modify: `backend/src/app.ts`, `frontend/app/settings/page.tsx`

**Interfaces:**
- Produces: `POST /api/account/wipe` (requireUser, service role) — видаляє всі рядки користувача з усіх 6 таблиць; у Settings — кнопка «Видалити всі мої дані» з confirm; статична сторінка `/privacy` з переліком даних і третіх сторін.

- [ ] **Step 1: Роут** — у `backend/src/app.ts`:

```ts
app.post('/api/account/wipe', requireUser, async (c) => {
  const userId = c.get('userId');
  const db = adminClient();
  for (const table of ['notifications', 'task_items', 'plans', 'tasks', 'dumps'] as const) {
    await db.from(table).delete().eq('user_id', userId);
  }
  await db.from('profiles').update({
    rules_text: '', telegram_chat_id: null, telegram_link_code: null,
  }).eq('user_id', userId);
  return c.json({ ok: true });
});
```

- [ ] **Step 2: Privacy-сторінка**

`frontend/app/privacy/page.tsx`:
```tsx
export default function Privacy() {
  return (
    <main className="mx-auto max-w-md space-y-3 p-6 text-sm leading-relaxed">
      <h1 className="text-xl font-bold">Приватність</h1>
      <p>Ми зберігаємо мінімум: ваш email, профіль планування (місто, робочі години, правила), тексти дампів і задачі. Точна геолокація не збирається — лише назва міста для прогнозу погоди.</p>
      <p>Дані обробляються сервісами: OpenAI (парсинг і планування; за политикою OpenAI API дані не використовуються для тренування моделей), Open-Meteo (погода, без персональних даних), Telegram (лише якщо ви підключили бота). Дані зберігаються в Supabase (регіон ЄС, Франкфурт).</p>
      <p>Ви можете будь-коли видалити всі свої дані: Налаштування → «Видалити всі мої дані».</p>
      <p>Контакт: demo@braindump.app</p>
    </main>
  );
}
```

- [ ] **Step 3: Кнопка в Settings** — після кнопки «Вийти»:

```tsx
<button className="w-full rounded-xl border border-red-300 p-3 text-red-600"
  onClick={async () => {
    if (!confirm('Видалити ВСІ ваші задачі, плани й дампи? Це незворотно.')) return;
    await api('/api/account/wipe', { method: 'POST', body: '{}' });
    alert('Дані видалено');
    location.reload();
  }}>
  🗑 Видалити всі мої дані
</button>
<a href="/privacy" className="block text-center text-xs text-gray-400 underline">Політика приватності</a>
```
(додати `import { api } from '@/lib/api';`)

- [ ] **Step 4: Перевірка вручну.** Wipe → tasks/plans/dumps порожні, профіль лишився, логін працює.

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: privacy page and full data wipe"
```

---

### Task 21: Демо-дані, README, фінальна перевірка

**Files:**
- Create: `backend/scripts/seed-demo.mjs`
- Modify: `README.md`

- [ ] **Step 1: Демо-сід** — «вчорашня» історія, щоб акаунт не був порожній:

`backend/scripts/seed-demo.mjs`:
```js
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
```

Run як seed-user. Expected: `demo data seeded`.

- [ ] **Step 2: README.md** — заповнити: назва, публічні URL (фронт/бек), демо-креди, скріншоти флоу, стек, як запустити локально (env-таблиця), архітектурна діаграма зі спеки, список фіч P0–P3.

- [ ] **Step 3: Фінальний чек по критеріях спеки (виконати всі, зафіксувати результат у README):**
  1. З телефона: логін → дамп голосом 5+ задач → Inbox коректний → план ≤ 20 с/крок.
  2. 11 год задач у 8-год дні → план не перевищує день, overflow з причиною.
  3. Дощовий день + outdoor-задача → попередження/пересув.
  4. Telegram: capture працює; пуш «час виїжджати» приходить ±2 хв; без дублікатів.
  5. «На вечерю борщ» → чеклист + КБЖУ.
  6. Console без помилок; 375px без горизонтального скролу; Lighthouse mobile ≥ 85.
  7. Wipe даних працює; /privacy відкривається.

- [ ] **Step 4: Останній деплой + Commit**

```powershell
git add -A; git commit -m "chore: demo seed, README, final verification"
```

---

## Порядок жертвування (з спеки)

Якщо час закінчується: **Task 19 (grocery)** → **Task 18 (пуші; лишити Task 17 capture)** → голосовий ввід у replan (лишити текст). Core (Tasks 1–13) не ріжеться ніколи.
