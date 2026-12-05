-- Blocking a user also removes Close Friends relationships in both directions.
-- This prevents old Close Friends access from silently returning after an unblock.
create or replace function private.block_user(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare actor_id uuid := auth.uid();
begin
  if actor_id is null then raise exception 'Sign in required'; end if;
  if target_user_id is null or target_user_id = actor_id then raise exception 'You cannot block this account'; end if;
  if not exists (select 1 from public.profiles p where p.id = target_user_id) then raise exception 'Account not found'; end if;

  insert into public.user_blocks (blocker_id, blocked_id)
  values (actor_id, target_user_id)
  on conflict do nothing;

  delete from public.user_follows
    where (follower_id = actor_id and following_id = target_user_id)
       or (follower_id = target_user_id and following_id = actor_id);

  delete from public.user_close_friends
    where (owner_id = actor_id and friend_id = target_user_id)
       or (owner_id = target_user_id and friend_id = actor_id);
end;
$function$;
