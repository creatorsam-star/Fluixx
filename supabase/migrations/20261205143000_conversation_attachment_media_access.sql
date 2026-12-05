drop policy if exists "Conversation attachments readable by members" on storage.objects;
create policy "Conversation attachments readable by members"
on storage.objects for select to authenticated
using (
 bucket_id='user-media'
 and exists (
   select 1 from public.messages m
   join public.conversation_members cm on cm.conversation_id=m.conversation_id
   where m.media_path=name and cm.user_id=(select auth.uid())
 )
);
