create table if not exists public.e2ee_history_purge_consents (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  confirmed_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
alter table public.e2ee_history_purge_consents enable row level security;
revoke all on public.e2ee_history_purge_consents from anon, authenticated;
grant all on public.e2ee_history_purge_consents to service_role;