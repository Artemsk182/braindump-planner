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
