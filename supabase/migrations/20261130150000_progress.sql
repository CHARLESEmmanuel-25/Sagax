-- progress: test date (F03) and one aggregate per player-day (F26 to F29).
create table public.progress_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  test_date date,
  updated_at timestamptz not null default now()
);
alter table public.progress_profiles enable row level security;

create table public.progress_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null, -- in the player's time zone
  record jsonb not null,
  primary key (user_id, day)
);
alter table public.progress_days enable row level security;

-- RLS on, no policy: only the api function (service role) reads and writes these tables.
