drop policy if exists "authenticated users can read e2ee account directory" on public.e2ee_accounts;
create policy "conversation participants can discover e2ee peers"
on public.e2ee_accounts for select to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1
    from public.conversation_members mine
    join public.conversation_members peer
      on peer.conversation_id = mine.conversation_id
    where mine.user_id = (select auth.uid())
      and peer.user_id = e2ee_accounts.user_id
  )
);