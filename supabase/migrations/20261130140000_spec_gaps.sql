-- game: two new modes (training, placement) and the explanations already rewarded (F14).
alter table public.game_sessions drop constraint game_sessions_mode_check;
alter table public.game_sessions add constraint game_sessions_mode_check
  check (mode in ('daily', 'sprint', 'full_test', 'training', 'placement'));
alter table public.game_sessions add column explanations_read text[] not null default '{}';

-- entitlements: Premium period (filled later by the in-app purchase flow) and weekly full-test usage.
create table public.entitlements_premium (
  user_id uuid primary key references auth.users (id) on delete cascade,
  premium_until timestamptz not null,
  updated_at timestamptz not null default now()
);
alter table public.entitlements_premium enable row level security;

create table public.entitlements_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  week text not null, -- ISO week in the player's time zone, e.g. 2026-W49
  full_tests integer not null default 0 check (full_tests >= 0),
  primary key (user_id, week)
);
alter table public.entitlements_usage enable row level security;

-- RLS on, no policy: only the api function (service role) reads and writes these tables.
