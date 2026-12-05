create index if not exists chat_streaks_participant_one_idx on public.chat_streaks (participant_one);
create index if not exists chat_streaks_participant_two_idx on public.chat_streaks (participant_two);
create index if not exists conversations_created_by_idx on public.conversations (created_by);
create index if not exists moderation_audit_moderator_id_idx on public.moderation_audit (moderator_id);
create index if not exists moderation_audit_report_id_idx on public.moderation_audit (report_id);
create index if not exists notifications_actor_id_idx on public.notifications (actor_id);
create index if not exists post_comments_author_id_idx on public.post_comments (author_id);
create index if not exists saved_posts_post_id_idx on public.saved_posts (post_id);
create index if not exists story_views_viewer_id_idx on public.story_views (viewer_id);
create index if not exists user_blocks_blocked_id_idx on public.user_blocks (blocked_id);
create index if not exists user_reports_reported_user_id_idx on public.user_reports (reported_user_id);
create index if not exists user_reports_reporter_id_idx on public.user_reports (reporter_id);
create index if not exists user_reports_reviewed_by_idx on public.user_reports (reviewed_by);

drop policy if exists "moderators read moderation audit" on public.moderation_audit;
create policy "moderators read moderation audit" on public.moderation_audit
for select to authenticated
using (coalesce((((select auth.jwt()) -> 'app_metadata') ->> 'role'), '') = 'moderator');

drop policy if exists "Users can view their own reports" on public.user_reports;
drop policy if exists "moderators read all reports" on public.user_reports;
create policy "reporters and moderators can read reports" on public.user_reports
for select to authenticated
using (
  reporter_id = (select auth.uid())
  or coalesce((((select auth.jwt()) -> 'app_metadata') ->> 'role'), '') = 'moderator'
);

drop policy if exists "moderators update reports" on public.user_reports;
create policy "moderators update reports" on public.user_reports
for update to authenticated
using (coalesce((((select auth.jwt()) -> 'app_metadata') ->> 'role'), '') = 'moderator')
with check (coalesce((((select auth.jwt()) -> 'app_metadata') ->> 'role'), '') = 'moderator');
