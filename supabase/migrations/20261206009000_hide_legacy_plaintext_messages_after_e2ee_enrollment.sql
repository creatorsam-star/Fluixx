drop policy if exists "conversation members can read messages" on public.messages;
create policy "conversation members can read messages"
on public.messages for select to authenticated
using (
  exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = messages.conversation_id
      and cm.user_id = (select auth.uid())
  )
  and not exists (
    select 1 from public.conversations c
    where c.id = messages.conversation_id
      and c.kind = 'direct'
      and exists (
        select 1 from public.conversation_members cm
        join public.e2ee_accounts ea on ea.user_id = cm.user_id
        where cm.conversation_id = c.id
      )
  )
);