-- progress: the kind of test the player prepares (onboarding 1/3, home « TON TEST … »).
alter table public.progress_profiles
  add column test_type text check (test_type in ('company', 'public_exam', 'none'));
