# FLUIXX pre-release acceptance checklist

This is a development checklist, not evidence that physical-device testing has already passed. Do not invite the public until the required privacy, safety and Android checks are complete.

## Owner setup guide

Follow [Android, email and push setup](ANDROID_EMAIL_PUSH_SETUP.md) for the exact Android APK, Supabase redirect and FCM/EAS steps.

## One-time Supabase dashboard setup

1. Open the dedicated FLUIXX Supabase project.
2. Go to Authentication → URL Configuration.
3. Add `fluixx://auth-callback` to Redirect URLs.
4. Save and test confirmation and password-reset links in a built Android app.

## Android build and test accounts

- Create an Expo SDK 57 development build using the project's Expo configuration.
- Test with two separately registered accounts on two Android devices, or one device plus a supported emulator.
- Rebuild the native app after changing native plugins.
- Use test-only accounts and media. Never use personal/private data for destructive deletion tests.

## Authentication and profile

- Sign up, verify email, sign in, sign out and reset password.
- Test expired/used confirmation and reset links.
- Create/edit profile; test invalid, too-short, too-long and duplicate usernames.
- Toggle private account and verify follow requests require approval.
- Test public follow, unfollow, block and unblock using both accounts.

## Media, feed and Stories

- Upload an image and a video below the configured 25 MiB limit.
- Confirm unsupported media and over-limit files are rejected.
- Publish an image/video post and a Story; test 24-hour expiry.
- Verify a second account can view only posts/Stories allowed by audience, follow status and block rules.
- Confirm a second account cannot list or fetch another user's unshared private media.
- Test feed and Story video playback on a physical Android device.

## Messaging and voice notes

- Create a direct conversation and a group conversation.
- Test text, attachment and voice-note sending and playback.
- Verify only conversation members can read messages and attachment objects.
- Test realtime delivery while both devices are online, then reconnect after a network interruption.
- Confirm push messages do not expose message text on the lock screen.
- Do not describe messaging as end-to-end encrypted; E2EE is not implemented.

## Notifications and abuse controls

- Trigger a follow, like and comment from the second account; confirm the recipient sees an in-app notification.
- Verify mark-one-read and mark-all-read work.
- Confirm account A cannot read, edit or delete account B's notifications.
- Confirm authenticated users can update only `notifications.read_at`, not recipient, actor, kind, message or entity.
- Exercise each write throttle at and above its limit: posts, comments, messages, follows and reports.
- Confirm blocked relationships suppress social notifications.

## Moderation

- Create a report from a normal test account.
- Confirm a normal user cannot read the global moderation queue or update another user's report.
- Assign a trusted moderator claim using the procedure in `STAFF_SETUP.md`; never use `user_metadata`.
- Sign the moderator out/in and confirm the moderation queue appears.
- Move a report through reviewing, actioned and dismissed; verify the audit record captures moderator, status transition, note and timestamp.
- Revoke moderator role and confirm access is denied after the moderator refreshes their session.

## Account data export and deletion

- Export a test account with posts, Stories, media metadata, follows, notifications and messages.
- Confirm the JSON file can be saved/shared from Android.
- Confirm exported message records include only messages authored by the exporting account, not other participants' private messages.
- Test deletion only on a disposable test account.
- Verify storage objects are removed and Auth deletion cascades through profile, media metadata, posts, Stories, messages, follows, reports, notifications and push tokens.
- Verify another participant may retain their own conversation history and previously delivered message copies as explained in the app.

## Push notifications

- Configure an EAS project ID and Android push credentials using the account owner's Expo setup.
- Build and install the Android development build.
- Grant notification permission and register a token.
- Send a test message while the recipient app is backgrounded; tap the notification and confirm it opens the correct conversation.
- Test denied permission, disabled push and invalid/expired token behavior.
- Push delivery is not verified until this physical-device test passes.

## Release readiness

- Review current npm audit output and remediate high/critical production issues without blindly forcing dependency upgrades.
- Publish a privacy policy, terms, community guidelines and a support contact.
- Confirm account deletion and data export work end to end.
- Confirm backups/restore and operational incident response.
- Review storage and bandwidth consumption before increasing test users.
- Obtain independent security review before claiming E2EE or launching high-risk privacy features.

## Known limitations at this stage

- Physical Android and two-account acceptance tests are outstanding.
- EAS project configuration, Android push credentials and actual push delivery remain to be completed by the project owner.
- Messaging is not end-to-end encrypted.
- Appeals, moderator suspension tools, post/content takedown workflows and automated spam/fraud monitoring are not implemented.
- Voice/video calls, AI generation tools and paid subscriptions are not yet implemented.
- No creator cash payouts are enabled.
