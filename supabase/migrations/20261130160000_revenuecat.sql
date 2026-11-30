-- entitlements: Premium mirrored from RevenueCat webhooks (trial flag, out-of-order protection).
alter table public.entitlements_premium add column is_trial boolean not null default false;
alter table public.entitlements_premium add column last_event_at timestamptz;
