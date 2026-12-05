create or replace function private.enforce_feed_event_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_count integer;
begin
  if v_user_id is null then
    return new;
  end if;
  if new.user_id is distinct from v_user_id then
    raise exception 'Feed event owner does not match the signed-in user'
      using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':feed_events', 0));

  select count(*)::integer into v_count
  from private.rate_limit_events
  where user_id = v_user_id
    and action = 'feed_events'
    and created_at > now() - interval '10 minutes';

  if v_count >= 600 then
    raise exception 'Feed activity is being recorded too quickly. Please slow down.'
      using errcode = 'P0001';
  end if;

  insert into private.rate_limit_events(user_id, action)
  values (v_user_id, 'feed_events');

  return new;
end;
$function$;

revoke all on function private.enforce_feed_event_rate_limit() from public, anon, authenticated;
drop trigger if exists enforce_feed_event_rate_limit on public.feed_events;
create trigger enforce_feed_event_rate_limit
before insert on public.feed_events
for each row execute function private.enforce_feed_event_rate_limit();
