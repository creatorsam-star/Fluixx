-- Keep a live-room membership bound to the user and room it was created for.
create or replace function private.guard_live_room_member_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  host uuid;
begin
  if new.room_id is distinct from old.room_id
     or new.user_id is distinct from old.user_id
     or new.joined_at is distinct from old.joined_at then
    raise exception 'Live-room membership identity is immutable';
  end if;

  select lr.host_id into host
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

  return new;
end;
$$;

drop trigger if exists guard_live_room_member_update on public.live_room_members;
create trigger guard_live_room_member_update
before update on public.live_room_members
for each row execute function private.guard_live_room_member_update();

revoke all on function private.guard_live_room_member_update() from public, anon, authenticated;

drop policy if exists "Users and hosts can add room members" on public.live_room_members;
create policy "Users and hosts can add room members" on public.live_room_members
for insert to authenticated
with check (
  (
    user_id = (select auth.uid())
    and role = 'viewer'
    and exists (
      select 1 from public.live_rooms lr
      where lr.id = live_room_members.room_id
        and lr.status = 'live'
        and not private.is_blocked_with(lr.host_id)
    )
  )
  or
  (
    role = 'speaker'
    and exists (
      select 1 from public.live_rooms lr
      where lr.id = live_room_members.room_id
        and lr.host_id = (select auth.uid())
        and lr.status = 'live'
        and not private.is_blocked_with(user_id)
    )
  )
);
