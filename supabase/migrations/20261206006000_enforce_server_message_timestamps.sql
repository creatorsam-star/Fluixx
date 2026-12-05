create or replace function private.guard_message_insert()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  -- Message timestamps and initial lifecycle state are server-controlled.
  new.created_at := pg_catalog.now();
  new.edited_at := null;
  new.deleted_at := null;
  return new;
end;
$function$;

revoke all on function private.guard_message_insert() from public, anon, authenticated;

drop trigger if exists guard_message_insert on public.messages;
create trigger guard_message_insert
before insert on public.messages
for each row execute function private.guard_message_insert();