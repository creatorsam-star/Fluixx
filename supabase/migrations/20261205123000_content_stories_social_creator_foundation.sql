-- FLUIXX content foundation: posts, stories, likes, comments, creator profile settings and in-app notifications.
-- Media remains in private storage. No public bucket or public signed URLs are introduced.
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  media_path text not null,
  media_type text not null check (media_type in ('image','video')),
  caption text not null default '' check (char_length(caption) <= 2200),
  visibility text not null default 'public' check (visibility in ('public','followers')),
  comments_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists posts_author_created_idx on public.posts(author_id, created_at desc);
create index if not exists posts_created_idx on public.posts(created_at desc);
alter table public.posts enable row level security;
create policy "posts readable by audience" on public.posts for select to authenticated using (
 author_id = (select auth.uid()) or
 (visibility = 'public' and not exists (select 1 from public.user_blocks b where (b.blocker_id=(select auth.uid()) and b.blocked_id=author_id) or (b.blocker_id=author_id and b.blocked_id=(select auth.uid())))) or
 (visibility = 'followers' and exists (select 1 from public.user_follows f where f.follower_id=(select auth.uid()) and f.following_id=author_id and f.status='accepted') and not exists (select 1 from public.user_blocks b where (b.blocker_id=(select auth.uid()) and b.blocked_id=author_id) or (b.blocker_id=author_id and b.blocked_id=(select auth.uid()))))
);
create policy "users create own posts" on public.posts for insert to authenticated with check (author_id=(select auth.uid()));
create policy "users update own posts" on public.posts for update to authenticated using (author_id=(select auth.uid())) with check (author_id=(select auth.uid()));
create policy "users delete own posts" on public.posts for delete to authenticated using (author_id=(select auth.uid()));

create table if not exists public.post_likes (post_id uuid not null references public.posts(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now(), primary key(post_id,user_id));
alter table public.post_likes enable row level security;
create policy "likes visible with post" on public.post_likes for select to authenticated using (exists(select 1 from public.posts p where p.id=post_id));
create policy "users like as themselves" on public.post_likes for insert to authenticated with check (user_id=(select auth.uid()) and exists(select 1 from public.posts p where p.id=post_id));
create policy "users unlike themselves" on public.post_likes for delete to authenticated using (user_id=(select auth.uid()));
create index if not exists post_likes_user_idx on public.post_likes(user_id);

create table if not exists public.post_comments (id uuid primary key default gen_random_uuid(), post_id uuid not null references public.posts(id) on delete cascade, author_id uuid not null references auth.users(id) on delete cascade, body text not null check(char_length(body) between 1 and 2000), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
alter table public.post_comments enable row level security;
create index if not exists post_comments_post_created_idx on public.post_comments(post_id,created_at);
create policy "comments visible with post" on public.post_comments for select to authenticated using (exists(select 1 from public.posts p where p.id=post_id and p.comments_enabled));
create policy "users comment on visible posts" on public.post_comments for insert to authenticated with check (author_id=(select auth.uid()) and exists(select 1 from public.posts p where p.id=post_id and p.comments_enabled));
create policy "authors edit own comments" on public.post_comments for update to authenticated using (author_id=(select auth.uid())) with check (author_id=(select auth.uid()));
create policy "authors delete own comments" on public.post_comments for delete to authenticated using (author_id=(select auth.uid()));

create table if not exists public.stories (id uuid primary key default gen_random_uuid(), author_id uuid not null references auth.users(id) on delete cascade, media_path text not null, media_type text not null check(media_type in ('image','video')), caption text not null default '' check(char_length(caption)<=500), audience text not null default 'followers' check(audience in ('public','followers','close_friends')), expires_at timestamptz not null default(now()+interval '24 hours'), created_at timestamptz not null default now());
create index if not exists stories_expiry_idx on public.stories(expires_at);
create index if not exists stories_author_created_idx on public.stories(author_id,created_at desc);
alter table public.stories enable row level security;
create policy "active stories visible to audience" on public.stories for select to authenticated using (
 expires_at>now() and (author_id=(select auth.uid()) or
 (audience='public' and not exists(select 1 from public.user_blocks b where (b.blocker_id=(select auth.uid()) and b.blocked_id=author_id) or (b.blocker_id=author_id and b.blocked_id=(select auth.uid())))) or
 (audience in ('followers','close_friends') and exists(select 1 from public.user_follows f where f.follower_id=(select auth.uid()) and f.following_id=author_id and f.status='accepted') and not exists(select 1 from public.user_blocks b where (b.blocker_id=(select auth.uid()) and b.blocked_id=author_id) or (b.blocker_id=author_id and b.blocked_id=(select auth.uid()))))
 ));
create policy "users create own stories" on public.stories for insert to authenticated with check(author_id=(select auth.uid()) and expires_at<=now()+interval '25 hours' and expires_at>now());
create policy "users delete own stories" on public.stories for delete to authenticated using(author_id=(select auth.uid()));

create table if not exists public.story_views (story_id uuid not null references public.stories(id) on delete cascade, viewer_id uuid not null references auth.users(id) on delete cascade, viewed_at timestamptz not null default now(), primary key(story_id,viewer_id));
alter table public.story_views enable row level security;
create policy "story owners see viewers" on public.story_views for select to authenticated using(exists(select 1 from public.stories s where s.id=story_id and s.author_id=(select auth.uid())));
create policy "viewers record own views" on public.story_views for insert to authenticated with check(viewer_id=(select auth.uid()) and exists(select 1 from public.stories s where s.id=story_id and s.expires_at>now()));

create table if not exists public.creator_settings (user_id uuid primary key references auth.users(id) on delete cascade, creator_mode boolean not null default false, category text not null default 'general' check(char_length(category)<=40), website_url text check(website_url is null or char_length(website_url)<=300), updated_at timestamptz not null default now());
alter table public.creator_settings enable row level security;
create policy "creator settings readable by authenticated" on public.creator_settings for select to authenticated using(true);
create policy "users create own creator settings" on public.creator_settings for insert to authenticated with check(user_id=(select auth.uid()));
create policy "users update own creator settings" on public.creator_settings for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

create table if not exists public.notifications (id uuid primary key default gen_random_uuid(), recipient_id uuid not null references auth.users(id) on delete cascade, actor_id uuid references auth.users(id) on delete set null, kind text not null check(kind in ('follow','like','comment','story_view','message','system')), entity_id uuid, message text not null check(char_length(message) between 1 and 240), read_at timestamptz, created_at timestamptz not null default now());
create index if not exists notifications_recipient_created_idx on public.notifications(recipient_id,created_at desc);
alter table public.notifications enable row level security;
create policy "users read own notifications" on public.notifications for select to authenticated using(recipient_id=(select auth.uid()));
create policy "users mark own notifications read" on public.notifications for update to authenticated using(recipient_id=(select auth.uid())) with check(recipient_id=(select auth.uid()));
revoke insert,delete on public.notifications from anon,authenticated;
grant select,update on public.notifications to authenticated;
grant select,insert,update,delete on public.posts,public.post_likes,public.post_comments,public.stories,public.story_views,public.creator_settings to authenticated;
