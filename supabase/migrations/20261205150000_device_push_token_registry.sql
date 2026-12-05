create table if not exists public.device_push_tokens (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 expo_push_token text not null unique,
 platform text not null check(platform in ('android','ios','web')),
 device_label text,
 enabled boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists device_push_tokens_user_enabled_idx on public.device_push_tokens(user_id) where enabled=true;
alter table public.device_push_tokens enable row level security;
drop policy if exists "users manage own push tokens" on public.device_push_tokens;
create policy "users read own push tokens" on public.device_push_tokens for select to authenticated using(user_id=(select auth.uid()));
create policy "users register own push tokens" on public.device_push_tokens for insert to authenticated with check(user_id=(select auth.uid()));
create policy "users update own push tokens" on public.device_push_tokens for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy "users delete own push tokens" on public.device_push_tokens for delete to authenticated using(user_id=(select auth.uid()));
grant select,insert,update,delete on public.device_push_tokens to authenticated;
