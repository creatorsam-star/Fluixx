alter table public.user_reports
  add column if not exists moderator_note text not null default '' check (char_length(moderator_note) <= 1000),
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz;
create table if not exists public.moderation_audit (
  id bigint generated always as identity primary key,
  report_id uuid not null references public.user_reports(id) on delete cascade,
  moderator_id uuid references auth.users(id) on delete set null,
  old_status text not null, new_status text not null,
  note text not null default '' check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);
alter table public.moderation_audit enable row level security;
revoke all on public.moderation_audit from anon, authenticated;
grant select on public.moderation_audit to authenticated;
create policy "moderators read moderation audit" on public.moderation_audit for select to authenticated
using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'moderator');
create policy "moderators read all reports" on public.user_reports for select to authenticated
using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'moderator');
create policy "moderators update reports" on public.user_reports for update to authenticated
using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'moderator')
with check (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'moderator');
grant select on public.user_reports to authenticated;
grant update(status, moderator_note, reviewed_by, reviewed_at) on public.user_reports to authenticated;
create or replace function private.audit_moderation_report_update()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_moderator uuid := auth.uid();
  v_role text := coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '');
begin
  if v_role <> 'moderator' or v_moderator is null then
    raise exception 'Moderator access required.' using errcode = '42501';
  end if;
  if new.status is distinct from old.status or new.moderator_note is distinct from old.moderator_note then
    new.reviewed_by := v_moderator;
    new.reviewed_at := now();
    insert into public.moderation_audit(report_id, moderator_id, old_status, new_status, note)
    values (old.id, v_moderator, old.status, new.status, new.moderator_note);
  end if;
  return new;
end;
$$;
revoke all on function private.audit_moderation_report_update() from public, anon, authenticated;
drop trigger if exists audit_moderation_report_update on public.user_reports;
create trigger audit_moderation_report_update before update on public.user_reports
for each row execute function private.audit_moderation_report_update();
