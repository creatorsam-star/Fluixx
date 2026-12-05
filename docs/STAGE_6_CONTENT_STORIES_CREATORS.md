# Stage 6 — Feed, Stories, Engagement and Creator Foundation

## Database foundation deployed
The FLUIXX Supabase project now has:
- `posts`: image/video post metadata, caption, audience, comments toggle.
- `post_likes`: one like per user per post.
- `post_comments`: comments with author-only edit/delete.
- `stories`: audience setting and expiry timestamp (24-hour default).
- `story_views`: story-owner viewer list and viewer-owned view records.
- `creator_settings`: creator mode, category and optional website.
- `notifications`: recipient-private in-app notification records; clients cannot insert their own notifications.

RLS is enabled on all seven tables. Post/story policies enforce public-vs-private profile rules, accepted-follower access, expiry and block relationships. `close_friends` is a reserved audience value, not a working feature yet; until a close-friends list is implemented, it is not visible to other users. Private media remains in the existing private Storage bucket; these rows do not make media public. A trusted media-serving path must check the same audience rules before issuing short-lived signed URLs.

## Messaging progress
- Existing text-message UI and database are in place.
- The `messages` table is included in the `supabase_realtime` publication.
- The app still needs a per-conversation realtime subscription and reconnect/fallback handling before realtime messaging can be marked complete.
- The existing `messages.message_type` supports `voice`, `image`, and `video`, but upload/playback UI and safe attachment authorization are not complete.

## End-to-end encryption
E2EE is deliberately NOT marked complete. Do not label FLUIXX chats encrypted end-to-end until a reviewed protocol, identity/device key management, authenticated key verification, multi-device handling, key rotation, backup/recovery behavior, attachment encryption, and independent security testing are implemented. Do not invent a home-grown cryptographic protocol or send plaintext to a server while claiming E2EE.

## Push notifications
The in-app notifications table is only a data foundation. Push delivery needs Expo push tokens, device registration, a trusted server-side sender, invalid-token cleanup, user opt-in, notification preferences, and Android delivery tests. Never place a service-role key or push credentials in the mobile app.

## Android two-account acceptance test (must be run on real devices)
1. Install the same development build on two Android devices (or one device plus a second Android emulator).
2. Register Account A and Account B with separate email addresses; complete email confirmation.
3. Set A private; from B request to follow; confirm A sees and accepts the request.
4. Confirm B can see only permitted follower content after acceptance; block B from A and confirm access is denied.
5. Send A→B and B→A messages; verify sender identity, order, refresh and offline/reconnect behavior.
6. Send image, video and voice attachments only after attachment storage and audience checks are implemented; verify non-members cannot fetch them.
7. Publish a post and a story; check audience behavior, 24-hour expiry, like/comment actions and story viewer list.
8. Test push permission granted/denied, background delivery, tap routing, logout and token removal.
9. Capture logs and record Android OS/device versions. Do not use real personal content during testing.

## Remaining release blockers
- Feed, Stories, like/comment and creator settings screens and service functions.
- Secure media publishing and audience-aware signed URL delivery.
- Voice note recording/playback and attachment UI.
- Realtime subscriptions in the client and delivery/reconnect tests.
- Push token registration and trusted sender.
- E2EE design and audited implementation.
- Automated RLS integration tests and two-account Android acceptance test.
- Moderation review tools, report handling, account deletion/export, rate limits and abuse controls.
- Dependency audit and Android release build checks.

No paid service was enabled. Free quotas are for early development only; media storage, bandwidth, push volume, video processing and realtime usage may cost money as usage grows.


## Latest implementation update
- Home now loads the feed and active Stories, renders image posts, supports likes and comments, and can refresh.
- Create can publish existing private-library media as public/follower posts or follower Stories that expire after 24 hours.
- Creator Studio shows post, like and comment totals and saves category/website settings.
- Media remains in private Storage. Storage policies allow access only through readable posts/Stories or membership in the conversation that owns an attachment. Publishing requires a media record owned by the posting user.
- Chat now supports voice recording with preview/discard/send and image/video attachment selection. Voice playback is included. Feed and Story video playback now use Expo Video native controls.
- Push-token registration is opt-in and needs an Expo EAS project ID and Android development build. The authenticated `send-chat-push` Edge Function is deployed; it verifies message ownership, sends generic notifications without message text, and the app routes notification taps to the conversation.
- Push delivery is not verified until Expo project credentials and two physical Android accounts/devices are configured.

## Release blockers
- E2EE is not implemented; FLUIXX must not claim end-to-end encryption until a maintained protocol is independently reviewed and multi-device/key recovery/attachment encryption are implemented and audited.
- Real two-account Android testing, push credentials, full-screen Story playback, video playback, pagination, close-friends lists, invalid push-token cleanup, moderation review, account deletion/export, abuse controls, dependency audit and release build checks remain outstanding.
- Free quotas are for early development, not guaranteed at scale.