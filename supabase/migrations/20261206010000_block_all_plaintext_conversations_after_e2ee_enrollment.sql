create or replace function private.reject_plaintext_direct_messages_when_e2ee_enrolled()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if exists (
    select 1
    from public.conversations c
    where c.id = new.conversation_id
      and exists (
        select 1
        from public.conversation_members cm
        join public.e2ee_accounts ea on ea.user_id = cm.user_id
        where cm.conversation_id = c.id
      )
  ) then
    raise exception 'This conversation requires end-to-end encryption; plaintext message storage is blocked.'
      using errcode = '42501';
  end if;
  return new;
end;
$function$;
revoke all on function private.reject_plaintext_direct_messages_when_e2ee_enrolled() from public, anon, authenticated;

create or replace function private.guard_message_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if exists (
    select 1
    from public.conversations c
    where c.id = old.conversation_id
      and exists (
        select 1
        from public.conversation_members cm
        join public.e2ee_accounts ea on ea.user_id = cm.user_id
        where cm.conversation_id = c.id
      )
  ) then
    raise exception 'Legacy plaintext messages in an E2EE conversation are immutable.'
      using errcode = '42501';
  end if;

  if auth.uid() is null or old.sender_id <> auth.uid() then
    raise exception 'Only the message sender can change this message' using errcode = '42501';
  end if;
  if old.deleted_at is not null then
    raise exception 'Deleted messages cannot be changed' using errcode = '22023';
  end if;
  if new.id is distinct from old.id
     or new.conversation_id is distinct from old.conversation_id
     or new.sender_id is distinct from old.sender_id
     or new.message_type is distinct from old.message_type
     or new.media_path is distinct from old.media_path
     or new.created_at is distinct from old.created_at then
    raise exception 'Message identity and attachment fields are immutable' using errcode = '22023';
  end if;

  if new.deleted_at is distinct from old.deleted_at then
    if old.message_type <> 'text' or new.deleted_at is null or new.body is not null
       or new.edited_at is distinct from old.edited_at then
      raise exception 'Only text messages can be deleted from this client' using errcode = '22023';
    end if;
    new.deleted_at := pg_catalog.now();
    return new;
  end if;

  if new.body is distinct from old.body then
    if old.message_type <> 'text'
       or pg_catalog.now() > old.created_at + interval '15 minutes'
       or new.body is null
       or pg_catalog.length(pg_catalog.btrim(new.body)) = 0
       or pg_catalog.length(new.body) > 5000
       or new.edited_at is distinct from old.edited_at then
      raise exception 'This message cannot be edited' using errcode = '22023';
    end if;
    new.edited_at := pg_catalog.now();
    return new;
  end if;

  raise exception 'No permitted message change was supplied' using errcode = '22023';
end;
$function$;
revoke all on function private.guard_message_update() from public, anon, authenticated;

drop policy if exists "conversation members can read messages" on public.messages;
create policy "conversation members can read messages"
on public.messages for select to authenticated
using (
  exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = messages.conversation_id
      and cm.user_id = (select auth.uid())
  )
  and not exists (
    select 1 from public.conversation_members cm
    join public.e2ee_accounts ea on ea.user_id = cm.user_id
    where cm.conversation_id = messages.conversation_id
  )
);