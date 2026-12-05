create table if not exists public.e2ee_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  relay_user_id text not null unique,
  created_at timestamptz not null default now(),
  constraint e2ee_accounts_relay_user_id_check check (
    length(relay_user_id) between 8 and 200
    and relay_user_id !~ '[[:space:]]'
  )
);
alter table public.e2ee_accounts enable row level security;
drop policy if exists "authenticated users can read e2ee account directory" on public.e2ee_accounts;
create policy "authenticated users can read e2ee account directory"
on public.e2ee_accounts for select to authenticated using (true);
drop policy if exists "users register their own e2ee account" on public.e2ee_accounts;
create policy "users register their own e2ee account"
on public.e2ee_accounts for insert to authenticated
with check (user_id = (select auth.uid()));
revoke all on public.e2ee_accounts from anon, public;
grant select, insert on public.e2ee_accounts to authenticated;
revoke update, delete on public.e2ee_accounts from authenticated;

create or replace function private.guard_e2ee_account_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op = 'UPDATE' then
    raise exception 'E2EE account identity is immutable; use the account recovery flow' using errcode = '42501';
  end if;
  if auth.uid() is not null and new.user_id <> auth.uid() then
    raise exception 'E2EE account must belong to the signed-in user' using errcode = '42501';
  end if;
  return new;
end;
$function$;
revoke all on function private.guard_e2ee_account_identity() from public, anon, authenticated;
drop trigger if exists guard_e2ee_account_identity on public.e2ee_accounts;
create trigger guard_e2ee_account_identity
before insert or update on public.e2ee_accounts
for each row execute function private.guard_e2ee_account_identity();