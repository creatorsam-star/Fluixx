-- Private user reports for moderation review.
create table if not exists public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('spam','harassment','impersonation','inappropriate_content','other')),
  details text not null default '' check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open','reviewing','actioned','dismissed')),
  created_at timestamptz not null default now(),
  constraint user_reports_no_self check (reporter_id <> reported_user_id)
);
create index if not exists user_reports_status_created_idx on public.user_reports(status, created_at desc);
alter table public.user_reports enable row level security;
drop policy if exists "Users can submit reports as themselves" on public.user_reports;
create policy "Users can submit reports as themselves" on public.user_reports for insert to authenticated with check ((select auth.uid()) = reporter_id and reporter_id <> reported_user_id);
drop policy if exists "Users can view their own reports" on public.user_reports;
create policy "Users can view their own reports" on public.user_reports for select to authenticated using ((select auth.uid()) = reporter_id);
revoke update, delete on public.user_reports from anon, authenticated;
grant insert, select on public.user_reports to authenticated;
