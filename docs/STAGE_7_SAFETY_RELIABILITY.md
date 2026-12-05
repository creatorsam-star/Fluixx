# Stage 7 — Safety, abuse prevention and reliability

## Implemented in this stage

- **In-app notifications:** a dedicated Notifications screen lists recent follow, like and comment activity, distinguishes unread items, supports mark-one-read and mark-all-read, and refreshes on demand.
- **Database-generated social alerts:** accepted follows, post likes and post comments create notifications server-side. Self-notifications and notifications across a block relationship are suppressed. Message notifications continue to use the chat push sender.
- **Notification row protection:** users can read/delete only their own notifications and can update only the `read_at` column. They cannot rewrite notification ownership, actor, kind or message.
- **Write throttles:** database triggers apply per-account limits: 8 posts/hour, 25 comments/10 minutes, 50 messages/10 minutes, 30 follow actions/hour and 5 reports/day. A transaction advisory lock prevents concurrent requests from racing past the same limit.
- **Private rate-limit ledger:** rate-limit events are stored in a non-exposed `private` schema with no client role grants. Old events older than 48 hours are pruned during subsequent writes.

## Important boundaries

- These are baseline abuse controls, not a complete anti-bot or fraud system. Limits may be tuned after observing real traffic and should be supplemented with edge/network abuse monitoring before public launch.
- The report submission flow exists, but a secure moderator review console, staff role provisioning, appeal workflow and audit trail are not yet implemented. Never grant moderation powers based on user-editable profile metadata.
- Account export and account deletion workflows are not yet implemented. Auth-user deletion must be handled server-side, including cleanup of owned Storage objects and session revocation; do not delete Auth users directly from the mobile client.
- Push delivery still depends on EAS project configuration, Android credentials and device testing. In-app notifications do not depend on push delivery.
- No E2EE claim is made. Messaging is not end-to-end encrypted.
- Android accessibility, low-end device, network-failure and multi-account acceptance tests remain outstanding.

## Validation

- Migration applied to the dedicated FLUIXX Supabase project.
- Table-level RLS remains enabled on all public tables.
- GitHub Actions Expo Doctor and TypeScript checks must pass after the UI additions.
- Before release, test each throttle at its threshold, verify no cross-account notification access, verify notification update column restrictions, and test that block relationships suppress social notifications.
