# Stage 7 — Safety, abuse prevention and reliability

## Implemented

- **In-app notifications:** dedicated screen for follow, like and comment activity; unread indicators; mark-one-read and mark-all-read.
- **Server-generated social alerts:** accepted follows, post likes and post comments create notification rows. Self-notifications and block-related notifications are suppressed.
- **Notification access controls:** users can read/delete only their own notifications and can update only `read_at`.
- **Write throttles:** 8 posts/hour, 25 comments/10 minutes, 50 messages/10 minutes, 30 follow actions/hour and 5 reports/day. Transaction advisory locks protect concurrent writes.
- **Private rate-limit ledger:** event rows live in a non-exposed `private` schema; stale events are pruned during later writes.
- **Moderator queue:** reports can be moved to reviewing/actioned/dismissed from a staff-only screen.
- **Trusted staff authorization:** moderation uses a server-assigned `app_metadata.role = moderator` JWT claim, never user-editable profile metadata.
- **Audit trail:** each moderator status/note change records moderator, old/new status, note and timestamp in a separate RLS-protected table.

## Staff provisioning

A project owner must assign the trusted `role: moderator` claim to a staff user's **app_metadata** through a trusted Supabase Admin/API workflow. Never set this from the mobile app and never use `user_metadata`. The moderator must refresh/sign in again so the JWT contains the updated claim. No staff role is assigned automatically.

## Remaining release gates

- Account export/deletion is not yet implemented. Auth-user deletion must run server-side, clean up owned Storage objects, revoke sessions and then delete the Auth user.
- Appeals, moderator suspension tools, content takedown workflows and automated spam/fraud monitoring are not implemented.
- Push delivery still depends on EAS project configuration, Android credentials and physical-device tests.
- Android accessibility, low-end device, offline/retry and two-account acceptance tests remain outstanding.
- Messaging is not end-to-end encrypted.

## Validation

- Database migrations applied to the dedicated FLUIXX Supabase project.
- Test role denial for normal accounts, moderator-only report reads/updates, audit row creation, cross-account notification denial, block suppression and all write limits before public launch.
