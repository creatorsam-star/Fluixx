-- FLUIXX growth foundation: feed signals, saves, remix attribution and creator analytics.
-- This migration does not claim to implement ranking, video editing, calls, livestreaming or E2EE.
create table if not exists public.feed_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  event_type text not null check (event_type in ('impression','watch','like','comment','share','follow_author','not_interested','complete')),
  watch_ms integer not null default 0 check (watch_ms between 0 and 86400000),
  created_at timestamptz not null default now()
);
create index if not exists feed_events_user_recent_idx on public.feed_events(user_id, created_at desc);
create index if not exists feed_events_post_recent_idx on public.feed_events(post_id, created_at desc);
alter table public.feed_events enable row level security;
drop policy if exists "users write own feed events" on public.feed_events;
create policy "users write own feed events" on public.feed_events for insert to authenticated
with check (user_id=(select auth.uid()) and exists(select 1 from public.posts p where p.id=post_id));
drop policy if exists "users read own feed events" on public.feed_events;
create policy "users read own feed events" on public.feed_events for select to authenticated
using (user_id=(select auth.uid()));
grant select,insert on public.feed_events to authenticated;

create table if not exists public.saved_posts (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,post_id)
);
alter table public.saved_posts enable row level security;
drop policy if exists "users manage own saved posts" on public.saved_posts;
create policy "users manage own saved posts" on public.saved_posts for all to authenticated
using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
grant select,insert,delete on public.saved_posts to authenticated;

alter table public.posts add column if not exists remix_of uuid references public.posts(id) on delete set null;
create index if not exists posts_remix_of_idx on public.posts(remix_of) where remix_of is not null;

-- Per-author daily aggregates; exposed only to the author through RLS.
create table if not exists public.creator_daily_metrics (
  author_id uuid not null references auth.users(id) on delete cascade,
  metric_date date not null,
  post_count integer not null default 0 check(post_count>=0),
  impressions bigint not null default 0 check(impressions>=0),
  likes bigint not null default 0 check(likes>=0),
  comments bigint not null default 0 check(comments>=0),
  shares bigint not null default 0 check(shares>=0),
  primary key(author_id,metric_date)
);
alter table public.creator_daily_metrics enable row level security;
drop policy if exists "creators read own daily metrics" on public.creator_daily_metrics;
create policy "creators read own daily metrics" on public.creator_daily_metrics for select to authenticated
using(author_id=(select auth.uid()));
grant select on public.creator_daily_metrics to authenticated;

-- Metrics are populated by trusted server-side jobs/functions only.
revoke insert,update,delete on public.creator_daily_metrics from anon,authenticated;
