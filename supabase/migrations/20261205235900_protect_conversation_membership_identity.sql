-- Prevent authenticated members from moving their membership row into another
-- conversation or changing the identity/timestamp that establishes membership.
create or replace function private.guard_conversation_member_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.conversation_id is distinct from old.conversation_id
     or new.user_id is distinct from old.user_id
     or new.joined_at is distinct from old.joined_at then
    raise exception 'Conversation membership identity is immutable';
  end if;

  if new.last_read_at is not null and new.last_read_at > now() + interval '5 minutes' then
    raise exception 'Read position cannot be set in the future';
  end if;

  return new;
end;
$function$;

revoke all on function private.guard_conversation_member_update() from public, anon, authenticated;

drop trigger if exists guard_conversation_member_update on public.conversation_members;
create trigger guard_conversation_member_update
before update on public.conversation_members
for each row execute function private.guard_conversation_member_update();
