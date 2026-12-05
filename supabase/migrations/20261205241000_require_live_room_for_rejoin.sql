create or replace function private.guard_live_room_member_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  host uuid;
  room_status text;
begin
  if new.room_id is distinct from old.room_id
     or new.user_id is distinct from old.user_id
     or new.joined_at is distinct from old.joined_at then
    raise exception 'Live-room membership identity is immutable';
  end if;

  select lr.host_id, lr.status into host, room_status
  from public.live_rooms lr
  where lr.id = old.room_id;

  if host is null then
    raise exception 'Live room no longer exists';
  end if;

  if actor is null or (actor <> old.user_id and actor <> host) then
    raise exception 'Only the member or room host may update membership';
  end if;

  if private.is_blocked_with(old.user_id) then
    raise exception 'Live-room participation is unavailable due to block settings';
  end if;

  if actor = old.user_id and new.role <> 'viewer' then
    raise exception 'Members cannot promote themselves';
  end if;

  if new.role not in ('viewer', 'speaker') then
    raise exception 'Invalid live-room member role';
  end if;

  if old.left_at is not null and new.left_at is null and room_status <> 'live' then
    raise exception 'You can only rejoin a live broadcast';
  end if;

  return new;
end;
$$;

revoke all on function private.guard_live_room_member_update() from public, anon, authenticated;
