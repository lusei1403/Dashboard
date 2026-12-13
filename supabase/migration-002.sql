-- =====================================================================
-- Mein Dashboard – Datenbank-Update 002
-- Neu: wiederkehrende To-dos, Unteraufgaben, Fokus-Zeit.
-- Einmal im Supabase "SQL Editor" einfügen und auf "Run" klicken.
-- Ändert keine vorhandenen Daten und kann gefahrlos mehrmals laufen.
-- =====================================================================

alter table public.todos
  add column if not exists recurrence text
    check (recurrence is null or recurrence in ('none', 'daily', 'weekdays', 'weekly', 'monthly')),
  add column if not exists subtasks jsonb
    check (subtasks is null or jsonb_typeof(subtasks) = 'array'),
  add column if not exists focus_min integer
    check (focus_min is null or focus_min >= 0);
