create table public.task_notes (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  text text not null,
  source text not null default 'web_text' check (source in ('web_text','web_voice')),
  created_at timestamptz not null default now()
);

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  address text not null default '',
  lat numeric not null,
  lng numeric not null,
  created_at timestamptz not null default now()
);

alter table public.profiles add column sex text check (sex in ('m','f'));
alter table public.profiles add column birth_year int;
alter table public.profiles add column weight_kg numeric;
alter table public.profiles add column height_cm int;
alter table public.profiles add column activity_level numeric;
alter table public.profiles add column goal text check (goal in ('lose','maintain','gain'));

alter table public.tasks add column location_id uuid references public.locations on delete set null;

alter table public.task_notes enable row level security;
alter table public.locations enable row level security;

create policy "own task_notes" on public.task_notes for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own locations" on public.locations for all using (user_id = auth.uid()) with check (user_id = auth.uid());
