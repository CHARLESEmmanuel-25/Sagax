-- game: adaptive difficulty + per-category stats per player, and the sessions served.
create table public.game_players (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.game_players enable row level security;

create table public.game_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  mode text not null check (mode in ('daily', 'sprint', 'full_test')),
  questions jsonb not null,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index game_sessions_user_id_idx on public.game_sessions (user_id, created_at desc);
alter table public.game_sessions enable row level security;

-- engagement: XP, streak, goal, medals per player, and the reward of each session.
-- No foreign key to game tables: each module owns its tables.
create table public.engagement_states (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.engagement_states enable row level security;

create table public.engagement_rewards (
  session_id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  reward jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.engagement_rewards enable row level security;

-- RLS on, no policy: only the api function (service role) reads and writes these tables.
