create or replace function private.guard_live_room_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if new.id is distinct from old.id
     or new.host_id is distinct from old.host_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Live room identity and host are immutable';
  end if;

  if actor is null or actor <> old.host_id then
    raise exception 'Only the live room host may update the room';
  end if;

  if new.status is distinct from old.status then
    if old.status = 'scheduled' and new.status in ('live', 'ended') then
      if new.status = 'live' then
        new.started_at := coalesce(new.started_at, now());
        new.ended_at := null;
      else
        new.ended_at := coalesce(new.ended_at, now());
      end if;
    elsif old.status = 'live' and new.status = 'ended' then
      new.ended_at := coalesce(new.ended_at, now());
    else
      raise exception 'Invalid live room state transition';
    end if;
  elsif old.status = 'ended' then
    raise exception 'Ended live rooms cannot be modified';
  end if;

  if old.started_at is not null and new.started_at is distinct from old.started_at then
    raise exception 'Live room start time is immutable once set';
  end if;
  if old.ended_at is not null and new.ended_at is distinct from old.ended_at then
    raise exception 'Live room end time is immutable once set';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_live_room_update on public.live_rooms;
create trigger guard_live_room_update
before update on public.live_rooms
for each row execute function private.guard_live_room_update();

revoke all on function private.guard_live_room_update() from public, anon, authenticated;
