create table if not exists public.user_close_friends (
  owner_id uuid not null references auth.users(id) on delete cascade,
  friend_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, friend_id),
  check (owner_id <> friend_id)
);
create index if not exists user_close_friends_friend_idx on public.user_close_friends(friend_id);
alter table public.user_close_friends enable row level security;
drop policy if exists "owners manage close friends" on public.user_close_friends;
create policy "owners read own close friends" on public.user_close_friends for select to authenticated using (owner_id = (select auth.uid()));
create policy "owners add close friends they follow" on public.user_close_friends for insert to authenticated
with check (owner_id = (select auth.uid()) and exists (select 1 from public.user_follows f where f.follower_id=owner_id and f.following_id=friend_id and f.status='accepted'));
create policy "owners remove close friends" on public.user_close_friends for delete to authenticated using (owner_id = (select auth.uid()));
grant select, insert, delete on public.user_close_friends to authenticated;
drop policy if exists "active stories visible to audience" on public.stories;
create policy "active stories visible to audience" on public.stories for select to authenticated using (
 expires_at > now() and (
  author_id = (select auth.uid())
  or (audience='public' and exists(select 1 from public.profiles p where p.id=author_id and p.is_private=false)
      and not exists(select 1 from public.user_blocks b where (b.blocker_id=(select auth.uid()) and b.blocked_id=author_id) or (b.blocker_id=author_id and b.blocked_id=(select auth.uid()))))
  or (audience='followers' and exists(select 1 from public.user_follows f where f.follower_id=(select auth.uid()) and f.following_id=author_id and f.status='accepted')
      and not exists(select 1 from public.user_blocks b where (b.blocker_id=(select auth.uid()) and b.blocked_id=author_id) or (b.blocker_id=author_id and b.blocked_id=(select auth.uid()))))
  or (audience='close_friends' and exists(select 1 from public.user_close_friends cf where cf.owner_id=author_id and cf.friend_id=(select auth.uid()))
      and not exists(select 1 from public.user_blocks b where (b.blocker_id=(select auth.uid()) and b.blocked_id=author_id) or (b.blocker_id=author_id and b.blocked_id=(select auth.uid()))))
 )
);
