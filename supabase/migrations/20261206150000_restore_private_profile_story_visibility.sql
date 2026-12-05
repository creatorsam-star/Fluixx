-- Keep public Stories from bypassing private-account visibility.
-- Rebuild the policy with the same block checks and explicit public-profile gate.
drop policy if exists "active stories visible to audience" on public.stories;
create policy "active stories visible to audience" on public.stories
for select to authenticated
using (
  expires_at > now()
  and (
    author_id = (select auth.uid())
    or (
      audience = 'public'
      and exists (
        select 1 from public.profiles p
        where p.id = author_id and p.is_private = false
      )
      and not exists (
        select 1 from public.user_blocks b
        where (b.blocker_id = (select auth.uid()) and b.blocked_id = author_id)
           or (b.blocker_id = author_id and b.blocked_id = (select auth.uid()))
      )
    )
    or (
      audience = 'followers'
      and exists (
        select 1 from public.user_follows f
        where f.follower_id = (select auth.uid())
          and f.following_id = author_id
          and f.status = 'accepted'
      )
      and not exists (
        select 1 from public.user_blocks b
        where (b.blocker_id = (select auth.uid()) and b.blocked_id = author_id)
           or (b.blocker_id = author_id and b.blocked_id = (select auth.uid()))
      )
    )
    or (
      audience = 'close_friends'
      and exists (
        select 1 from public.user_close_friends cf
        where cf.owner_id = author_id
          and cf.friend_id = (select auth.uid())
      )
      and not exists (
        select 1 from public.user_blocks b
        where (b.blocker_id = (select auth.uid()) and b.blocked_id = author_id)
           or (b.blocker_id = author_id and b.blocked_id = (select auth.uid()))
      )
    )
  )
);
