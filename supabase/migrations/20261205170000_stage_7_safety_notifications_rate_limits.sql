-- Stage 7: safety, abuse throttling, and in-app social notifications.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.rate_limit_events (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  action text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_limit_events_user_action_time_idx
  on private.rate_limit_events(user_id, action, created_at desc);
revoke all on private.rate_limit_events from public, anon, authenticated;

create or replace function private.enforce_write_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_action text;
  v_window interval;
  v_max integer;
  v_count integer;
begin
  if v_user_id is null then return new; end if;
  v_action := tg_table_name;
  if v_action = 'posts' then
    v_window := interval '1 hour'; v_max := 8;
  elsif v_action = 'post_comments' then
    v_window := interval '10 minutes'; v_max := 25;
  elsif v_action = 'messages' then
    v_window := interval '10 minutes'; v_max := 50;
  elsif v_action = 'user_follows' then
    v_window := interval '1 hour'; v_max := 30;
  elsif v_action = 'user_reports' then
    v_window := interval '1 day'; v_max := 5;
  else
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':' || v_action, 0));
  select count(*)::integer into v_count
  from private.rate_limit_events
  where user_id = v_user_id and action = v_action
    and created_at > now() - v_window;
  if v_count >= v_max then
    raise exception 'You are doing that too often. Please wait and try again.'
      using errcode = 'P0001';
  end if;
  insert into private.rate_limit_events(user_id, action) values (v_user_id, v_action);
  delete from private.rate_limit_events where created_at < now() - interval '2 days';
  return new;
end;
$$;
revoke all on function private.enforce_write_rate_limit() from public, anon, authenticated;

drop trigger if exists enforce_posts_rate_limit on public.posts;
create trigger enforce_posts_rate_limit before insert on public.posts
for each row execute function private.enforce_write_rate_limit();
drop trigger if exists enforce_comments_rate_limit on public.post_comments;
create trigger enforce_comments_rate_limit before insert on public.post_comments
for each row execute function private.enforce_write_rate_limit();
drop trigger if exists enforce_messages_rate_limit on public.messages;
create trigger enforce_messages_rate_limit before insert on public.messages
for each row execute function private.enforce_write_rate_limit();
drop trigger if exists enforce_follows_rate_limit on public.user_follows;
create trigger enforce_follows_rate_limit before insert on public.user_follows
for each row execute function private.enforce_write_rate_limit();
drop trigger if exists enforce_reports_rate_limit on public.user_reports;
create trigger enforce_reports_rate_limit before insert on public.user_reports
for each row execute function private.enforce_write_rate_limit();

create or replace function private.create_social_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient uuid;
  v_actor uuid;
  v_kind text;
  v_entity uuid;
  v_message text;
begin
  v_actor := auth.uid();
  if v_actor is null then v_actor := coalesce(new.user_id, new.author_id, new.follower_id); end if;
  if tg_table_name = 'user_follows' then
    if new.status <> 'accepted' then return new; end if;
    if tg_op = 'UPDATE' and old.status = 'accepted' then return new; end if;
    v_recipient := new.following_id;
    v_kind := 'follow'; v_entity := null; v_message := 'started following you';
  elsif tg_table_name = 'post_likes' then
    select p.author_id into v_recipient from public.posts p where p.id = new.post_id;
    v_kind := 'like'; v_entity := new.post_id; v_message := 'liked your post';
  elsif tg_table_name = 'post_comments' then
    select p.author_id into v_recipient from public.posts p where p.id = new.post_id;
    v_kind := 'comment'; v_entity := new.post_id; v_message := 'commented on your post';
  else
    return new;
  end if;
  if v_recipient is null or v_actor is null or v_recipient = v_actor then return new; end if;
  if exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = v_recipient and b.blocked_id = v_actor)
       or (b.blocker_id = v_actor and b.blocked_id = v_recipient)
  ) then return new; end if;
  insert into public.notifications(recipient_id, actor_id, kind, entity_id, message)
  values (v_recipient, v_actor, v_kind, v_entity, v_message);
  return new;
end;
$$;
revoke all on function private.create_social_notification() from public, anon, authenticated;

drop trigger if exists notify_follow_accepted on public.user_follows;
create trigger notify_follow_accepted
after insert or update of status on public.user_follows
for each row execute function private.create_social_notification();
drop trigger if exists notify_post_like on public.post_likes;
create trigger notify_post_like after insert on public.post_likes
for each row execute function private.create_social_notification();
drop trigger if exists notify_post_comment on public.post_comments;
create trigger notify_post_comment after insert on public.post_comments
for each row execute function private.create_social_notification();

drop policy if exists "users mark own notifications read" on public.notifications;
create policy "users mark own notifications read"
on public.notifications for update to authenticated
using (recipient_id = (select auth.uid()))
with check (recipient_id = (select auth.uid()));
revoke update on public.notifications from anon, authenticated;
grant update(read_at) on public.notifications to authenticated;
drop policy if exists "users delete own notifications" on public.notifications;
create policy "users delete own notifications"
on public.notifications for delete to authenticated
using (recipient_id = (select auth.uid()));
grant delete on public.notifications to authenticated;
grant select on public.notifications to authenticated;
