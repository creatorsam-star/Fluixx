-- Bind chat attachments to the authenticated sender's own storage folder.
-- This prevents a sender from referencing another user's private media object.
drop policy if exists "members can send messages when no participant is blocked" on public.messages;
create policy "members can send messages when no participant is blocked"
on public.messages
for insert
to authenticated
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.conversation_members own_member
    where own_member.conversation_id = messages.conversation_id
      and own_member.user_id = (select auth.uid())
  )
  and not exists (
    select 1 from public.conversation_members other_member
    where other_member.conversation_id = messages.conversation_id
      and other_member.user_id <> (select auth.uid())
      and private.is_blocked_with(other_member.user_id)
  )
  and (
    media_path is null
    or (storage.foldername(media_path))[1] = (select auth.uid())::text
  )
);

drop policy if exists "Conversation attachments readable by members" on storage.objects;
create policy "Conversation attachments readable by members"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'user-media'
  and exists (
    select 1
    from public.messages m
    join public.conversation_members cm
      on cm.conversation_id = m.conversation_id
    where m.media_path = objects.name
      and cm.user_id = (select auth.uid())
      and (storage.foldername(m.media_path))[1] = m.sender_id::text
  )
);
