-- =====================================================================
-- Mein Dashboard – Datenbank (Supabase)
-- Einmal im Supabase "SQL Editor" einfügen und auf "Run" klicken.
-- Kann gefahrlos mehrmals ausgeführt werden. Falls Supabase vor
-- "destructive operations" warnt: "Run and enable RLS" wählen (unbedenklich,
-- es wird nur "falls vorhanden" Altes ersetzt, keine Daten gelöscht).
-- Jede Zeile gehört genau einem Konto (user_id); andere Konten sehen nichts.
-- =====================================================================

create table if not exists public.categories (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id         text not null,
  name       text not null,
  color      text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.todos (
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id             text not null,
  title          text not null,
  note           text,
  priority       smallint not null default 2 check (priority between 1 and 3),
  duration_min   integer not null default 30 check (duration_min > 0),
  due_date       date,
  category_id    text,
  status         text not null default 'backlog' check (status in ('backlog', 'week', 'today', 'done')),
  planned_date   date,
  scheduled_time text check (scheduled_time is null or scheduled_time ~ '^\d{2}:\d{2}$'),
  sort_order     double precision not null default 0,
  created_at     timestamptz not null default now(),
  completed_at   timestamptz,
  recurrence     text check (recurrence is null or recurrence in ('none', 'daily', 'weekdays', 'weekly', 'monthly')),
  subtasks       jsonb check (subtasks is null or jsonb_typeof(subtasks) = 'array'),
  focus_min      integer check (focus_min is null or focus_min >= 0),
  updated_at     timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.events (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id         text not null,
  title      text not null,
  date       date not null,
  start_time text not null check (start_time ~ '^\d{2}:\d{2}$'),
  end_time   text not null check (end_time ~ '^\d{2}:\d{2}$'),
  location   text,
  note       text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.health_entries (
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date         date not null,
  sleep_min    integer,
  steps        integer,
  resting_hr   integer,
  weight_kg    numeric(5, 1),
  workout_type text,
  workout_min  integer,
  energy       smallint check (energy is null or energy between 1 and 5),
  updated_at   timestamptz not null default now(),
  primary key (user_id, date)
);

-- Zeilenschutz (Row Level Security) für alle Tabellen einschalten
alter table public.categories     enable row level security;
alter table public.todos          enable row level security;
alter table public.events         enable row level security;
alter table public.health_entries enable row level security;

-- updated_at automatisch setzen
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['categories', 'todos', 'events', 'health_entries'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- Zugriffsschutz: jedes Konto sieht und ändert nur die eigenen Zeilen
do $$
declare t text;
begin
  foreach t in array array['categories', 'todos', 'events', 'health_entries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

create index if not exists todos_user_planned_idx on public.todos (user_id, planned_date);
create index if not exists events_user_date_idx on public.events (user_id, date);
