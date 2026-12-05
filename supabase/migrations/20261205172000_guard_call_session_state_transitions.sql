create or replace function private.guard_call_session_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if new.id is distinct from old.id
     or new.conversation_id is distinct from old.conversation_id
     or new.caller_id is distinct from old.caller_id
     or new.callee_id is distinct from old.callee_id
     or new.call_type is distinct from old.call_type
     or new.created_at is distinct from old.created_at then
    raise exception 'Call participants and call identity are immutable';
  end if;

  if actor is null or actor not in (old.caller_id, old.callee_id) then
    raise exception 'Only a call participant may update the call';
  end if;

  if old.status = 'ringing' then
    if actor = old.callee_id and new.status in ('accepted', 'declined', 'missed') then
      if new.status = 'accepted' then
        new.accepted_at := coalesce(new.accepted_at, now());
      else
        new.ended_at := coalesce(new.ended_at, now());
      end if;
    elsif actor = old.caller_id and new.status in ('cancelled', 'ended') then
      new.ended_at := coalesce(new.ended_at, now());
    else
      raise exception 'Invalid call state transition';
    end if;
  elsif old.status = 'accepted' and new.status = 'ended' then
    new.ended_at := coalesce(new.ended_at, now());
  else
    raise exception 'Call is already terminal';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_call_session_update on public.call_sessions;
create trigger guard_call_session_update
before update on public.call_sessions
for each row execute function private.guard_call_session_update();
