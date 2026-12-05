-- Allow media delivery only when a private object is referenced by content the viewer can read.
-- Keep the original owner-only rule; this additional policy is audience-gated by posts/stories RLS.
drop policy if exists "Published media readable by content audience" on storage.objects;
create policy "Published media readable by content audience"
on storage.objects for select to authenticated
using (
 bucket_id = 'user-media' and (
   exists (select 1 from public.posts p where p.media_path = name)
   or exists (select 1 from public.stories s where s.media_path = name and s.expires_at > now())
 )
);

drop policy if exists "users create own posts" on public.posts;
create policy "users create own posts" on public.posts for insert to authenticated
with check (
 author_id = (select auth.uid())
 and exists (select 1 from public.user_media m where m.user_id = (select auth.uid()) and m.storage_path = media_path)
);
drop policy if exists "users update own posts" on public.posts;
create policy "users update own posts" on public.posts for update to authenticated
using (author_id = (select auth.uid()))
with check (
 author_id = (select auth.uid())
 and exists (select 1 from public.user_media m where m.user_id = (select auth.uid()) and m.storage_path = media_path)
);
drop policy if exists "users create own stories" on public.stories;
create policy "users create own stories" on public.stories for insert to authenticated
with check (
 author_id = (select auth.uid())
 and expires_at <= now() + interval '25 hours'
 and expires_at > now()
 and exists (select 1 from public.user_media m where m.user_id = (select auth.uid()) and m.storage_path = media_path)
);
