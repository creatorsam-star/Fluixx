-- Users may only change the read marker on their own notifications.
create or replace function private.guard_notification_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.id is distinct from old.id
     or new.recipient_id is distinct from old.recipient_id
     or new.actor_id is distinct from old.actor_id
     or new.kind is distinct from old.kind
     or new.entity_id is distinct from old.entity_id
     or new.message is distinct from old.message
     or new.created_at is distinct from old.created_at then
    raise exception 'Notification content and identity are immutable';
  end if;
  if new.read_at is not null and new.read_at > now() + interval '5 minutes' then
    raise exception 'Notification read time cannot be in the future';
  end if;
  return new;
end;
$function$;
revoke all on function private.guard_notification_update() from public, anon, authenticated;
drop trigger if exists guard_notification_update on public.notifications;
create trigger guard_notification_update before update on public.notifications
for each row execute function private.guard_notification_update();

-- Moderators can review reports, but cannot rewrite their original evidence or reporter.
create or replace function private.guard_user_report_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor_id uuid := auth.uid();
  actor_role text := coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '');
begin
  if actor_role <> 'moderator' or actor_id is null then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;
  if new.id is distinct from old.id
     or new.reporter_id is distinct from old.reporter_id
     or new.reported_user_id is distinct from old.reported_user_id
     or new.reason is distinct from old.reason
     or new.details is distinct from old.details
     or new.created_at is distinct from old.created_at then
    raise exception 'Original report details are immutable';
  end if;
  if new.status not in ('open','reviewing','resolved','dismissed') then
    raise exception 'Invalid report status';
  end if;
  new.reviewed_by := actor_id;
  new.reviewed_at := now();
  return new;
end;
$function$;
revoke all on function private.guard_user_report_update() from public, anon, authenticated;
drop trigger if exists guard_user_report_update on public.user_reports;
create trigger guard_user_report_update before update on public.user_reports
for each row execute function private.guard_user_report_update();
