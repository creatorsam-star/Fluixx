drop policy if exists "users register their own e2ee account" on public.e2ee_accounts;
drop policy if exists "users can read their own e2ee account" on public.e2ee_accounts;
create policy "users can read their own e2ee account"
on public.e2ee_accounts for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "users can register their own e2ee account" on public.e2ee_accounts;
create policy "users can register their own e2ee account"
on public.e2ee_accounts for insert to authenticated
with check (user_id = (select auth.uid()));

revoke update, delete on public.e2ee_accounts from authenticated;
grant select, insert on public.e2ee_accounts to authenticated;