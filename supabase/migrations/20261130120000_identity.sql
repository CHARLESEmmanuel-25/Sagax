-- identity: one profile per Supabase Auth user (anonymous first, then linked).
-- No e-mail or name here: Supabase Auth keeps them.
create table public.identity_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  is_anonymous boolean not null default true,
  providers text[] not null default '{}'
    check (providers <@ array['apple', 'google', 'email']::text[]),
  created_at timestamptz not null default now(),
  linked_at timestamptz
);

-- RLS on, no policy: the app never reads tables directly, only through the api function
-- (service role). Anonymous and authenticated clients are denied by default.
alter table public.identity_profiles enable row level security;
