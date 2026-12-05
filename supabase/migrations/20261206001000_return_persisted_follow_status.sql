-- Return the actual persisted follow status after the conflict-preserving upsert.
-- Previously an existing accepted follow to a newly-private account could be
-- preserved in the table while the RPC incorrectly returned "pending".
create or replace function private.follow_user(target_user_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor_id uuid := auth.uid();
  target_private boolean;
  next_status text;
begin
  if actor_id is null then raise exception 'Sign in required'; end if;
  if target_user_id is null or target_user_id = actor_id then raise exception 'You cannot follow this account'; end if;

  if exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = actor_id and b.blocked_id = target_user_id)
       or (b.blocker_id = target_user_id and b.blocked_id = actor_id)
  ) then raise exception 'This follow is unavailable'; end if;

  select p.is_private into target_private from public.profiles p where p.id = target_user_id;
  if not found then raise exception 'Account not found'; end if;
  next_status := case when coalesce(target_private, false) then 'pending' else 'accepted' end;

  insert into public.user_follows (follower_id, following_id, status)
  values (actor_id, target_user_id, next_status)
  on conflict (follower_id, following_id) do update
    set status = case when public.user_follows.status = 'accepted' then 'accepted' else excluded.status end,
        updated_at = now()
  returning status into next_status;

  return next_status;
end;
$function$;
