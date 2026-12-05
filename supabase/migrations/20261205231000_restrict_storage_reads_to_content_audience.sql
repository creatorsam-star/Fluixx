-- Restrict private-bucket reads to the same audiences enforced by content RLS.
-- The previous policy exposed every post/story media object to any signed-in user.
drop policy if exists "Published media readable by content audience" on storage.objects;

create policy "Published media readable by content audience"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'user-media'
  and (
    exists (
      select 1
      from public.posts p
      join public.profiles author on author.id = p.author_id
      where p.media_path = objects.name
        and (
          (p.author_id = (select auth.uid()))
          or (
            author.is_private = false
            and p.visibility = 'public'
            and not exists (
              select 1 from public.user_blocks b
              where (b.blocker_id = (select auth.uid()) and b.blocked_id = p.author_id)
                 or (b.blocker_id = p.author_id and b.blocked_id = (select auth.uid()))
            )
          )
          or (
            exists (
              select 1 from public.user_follows f
              where f.follower_id = (select auth.uid())
                and f.following_id = p.author_id
                and f.status = 'accepted'
            )
            and not exists (
              select 1 from public.user_blocks b
              where (b.blocker_id = (select auth.uid()) and b.blocked_id = p.author_id)
                 or (b.blocker_id = p.author_id and b.blocked_id = (select auth.uid()))
            )
          )
        )
    )
    or exists (
      select 1
      from public.stories s
      join public.profiles author on author.id = s.author_id
      where s.media_path = objects.name
        and s.expires_at > now()
        and (
          s.author_id = (select auth.uid())
          or (
            s.audience = 'public'
            and author.is_private = false
            and not exists (
              select 1 from public.user_blocks b
              where (b.blocker_id = (select auth.uid()) and b.blocked_id = s.author_id)
                 or (b.blocker_id = s.author_id and b.blocked_id = (select auth.uid()))
            )
          )
          or (
            s.audience = 'followers'
            and exists (
              select 1 from public.user_follows f
              where f.follower_id = (select auth.uid())
                and f.following_id = s.author_id
                and f.status = 'accepted'
            )
            and not exists (
              select 1 from public.user_blocks b
              where (b.blocker_id = (select auth.uid()) and b.blocked_id = s.author_id)
                 or (b.blocker_id = s.author_id and b.blocked_id = (select auth.uid()))
            )
          )
          or (
            s.audience = 'close_friends'
            and exists (
              select 1 from public.user_close_friends cf
              where cf.owner_id = s.author_id
                and cf.friend_id = (select auth.uid())
            )
            and not exists (
              select 1 from public.user_blocks b
              where (b.blocker_id = (select auth.uid()) and b.blocked_id = s.author_id)
                 or (b.blocker_id = s.author_id and b.blocked_id = (select auth.uid()))
            )
          )
        )
    )
  )
);
