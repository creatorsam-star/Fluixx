create table if not exists private.call_push_delivery_claims (
  call_id uuid not null references public.call_sessions(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (call_id, recipient_id)
);
alter table private.call_push_delivery_claims enable row level security;
revoke all on table private.call_push_delivery_claims from public, anon, authenticated;
grant all on table private.call_push_delivery_claims to service_role;
