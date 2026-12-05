-- Correct actor lookup: each source table has different actor column names.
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
  if tg_table_name = 'user_follows' then
    v_actor := new.follower_id;
    if new.status <> 'accepted' then return new; end if;
    if tg_op = 'UPDATE' and old.status = 'accepted' then return new; end if;
    v_recipient := new.following_id;
    v_kind := 'follow'; v_entity := null; v_message := 'started following you';
  elsif tg_table_name = 'post_likes' then
    v_actor := new.user_id;
    select p.author_id into v_recipient from public.posts p where p.id = new.post_id;
    v_kind := 'like'; v_entity := new.post_id; v_message := 'liked your post';
  elsif tg_table_name = 'post_comments' then
    v_actor := new.author_id;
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
