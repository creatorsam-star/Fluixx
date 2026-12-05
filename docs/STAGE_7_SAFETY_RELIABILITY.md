# Stage 7 — Safety, abuse prevention and reliability

**Implementation status: complete.** Physical-device and two-account acceptance tests remain release gates. See [trusted staff setup](STAFF_SETUP.md).

## Implemented

- In-app notifications for follows, likes and comments, unread states and mark-read controls.
- Database-generated social notifications suppress self-notifications and block-related alerts.
- Users can only read/delete their own notifications and can update only the `read_at` column.
- Database write throttles: 8 posts/hour, 25 comments/10 minutes, 50 messages/10 minutes, 30 follow actions/hour and 5 reports/day.
- Private rate-limit event ledger with no client grants.
- Staff-only moderation queue with trusted `app_metadata.role = moderator` authorization and an audit trail.
- Account data export creates a JSON file that can be saved/shared from the device. It includes account records, media metadata and messages in conversations the user belongs to; original media bytes are not bundled.
- Permanent account deletion removes the user's storage folder and deletes the Auth user. Foreign-key cascades remove associated FLUIXX database records.

## Staff provisioning

A project owner must assign the trusted `role: moderator` claim to a staff user's **app_metadata** through the trusted SQL procedure in [STAFF_SETUP.md](STAFF_SETUP.md). Never set it from the mobile app and never use `user_metadata`. The moderator must refresh/sign in again so the JWT contains the updated claim. No staff role is assigned automatically.

## Account deletion notes

- Account deletion is irreversible and must be explicitly confirmed in the app.
- Storage deletion and Auth deletion cannot share one database transaction. The function removes stored media first and proceeds to Auth deletion only if storage cleanup succeeds.
- Other conversation participants may retain copies of messages already delivered to them.
- Already-issued access JWTs can remain cryptographically valid until expiry; refresh sessions are revoked/deleted with the Auth user. RLS and membership deletion restrict subsequent access, but this is not represented as instant global token revocation.
- The JSON export includes data records but not original uploaded media bytes.

## Remaining release gates

- Appeals, moderator suspension tools, content takedown workflows and automated spam/fraud monitoring are not implemented.
- Push delivery still depends on EAS project configuration, Android credentials and physical-device tests.
- Android accessibility, low-end device, offline/retry and two-account acceptance tests remain outstanding.
- Messaging is not end-to-end encrypted.
- Social mutation SECURITY DEFINER implementations now live in the unexposed `private` schema. Public RPC entry points are SECURITY INVOKER wrappers. The Supabase security advisor returned zero findings after this change.

## Validation checklist

- Verify normal users cannot read or update reports as moderators.
- Verify moderator audit rows are created on each status/note change.
- Verify notification ownership and read_at-only updates.
- Test each write limit at and above its threshold.
- Test data export for an account with no rows and with each feature populated.
- Test account deletion with a media-only account and an account with posts, stories, messages and group conversations.
