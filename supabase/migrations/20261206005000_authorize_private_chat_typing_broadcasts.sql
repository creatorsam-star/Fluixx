create policy "chat members can receive private typing broadcasts"
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'
  and (select realtime.topic()) ~ '^chat:[0-9a-fA-F-]{36}$'
  and exists (
    select 1
    from public.conversation_members cm
    where cm.conversation_id = substring((select realtime.topic()) from 6)::uuid
      and cm.user_id = (select auth.uid())
  )
  and not exists (
    select 1
    from public.conversation_members other_member
    where other_member.conversation_id = substring((select realtime.topic()) from 6)::uuid
      and other_member.user_id <> (select auth.uid())
      and private.is_blocked_with(other_member.user_id)
  )
);

create policy "chat members can send private typing broadcasts"
on realtime.messages
for insert
to authenticated
with check (
  extension = 'broadcast'
  and (select realtime.topic()) ~ '^chat:[0-9a-fA-F-]{36}$'
  and exists (
    select 1
    from public.conversation_members cm
    where cm.conversation_id = substring((select realtime.topic()) from 6)::uuid
      and cm.user_id = (select auth.uid())
  )
  and not exists (
    select 1
    from public.conversation_members other_member
    where other_member.conversation_id = substring((select realtime.topic()) from 6)::uuid
      and other_member.user_id <> (select auth.uid())
      and private.is_blocked_with(other_member.user_id)
  )
);