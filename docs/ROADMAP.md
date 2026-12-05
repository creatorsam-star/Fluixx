# FLUIXX Build Roadmap

This roadmap is designed around a **$0 startup budget**. Free tiers are for development and small tests, not a guarantee of free operation at scale.

## Stage 0 — Product and risk foundation — COMPLETE
- Product vision, Android-first direction and $0 budget guardrails documented.
- MVP scope, Premium offer, no-creator-payout policy, privacy, age-safety and moderation baselines documented.
- See [Stage 0 Foundation](STAGE_0_FOUNDATION.md).

## Stage 1 — App foundation — IMPLEMENTED; AUTOMATED CHECKS PASSED
- Expo / React Native TypeScript project, navigation and core screens added.
- GitHub Actions dependency checks, Expo Doctor and TypeScript validation passed.
- Android device launch and tab verification remain outstanding.
- See [Stage 1 App Foundation](STAGE_1_APP_FOUNDATION.md).

## Stage 2 — Identity and profiles — BACKEND FOUNDATION IMPLEMENTED
- Dedicated FLUIXX Supabase project separate from OmniBiz.
- Profiles table, username constraints, RLS, email/password authentication and profile onboarding/edit UI added.
- Email confirmation and password recovery deep-link completion, real-device email tests and cross-account authorization tests remain outstanding.
- Private-account/follow-approval controls remain disabled until implemented.
- See [Stage 2 Identity](STAGE_2_IDENTITY.md).

## Stage 3 — Media foundation — PRIVATE LIBRARY IMPLEMENTED
- Private bucket, owner-folder Storage policies and owner-only metadata table.
- Gallery image/video selection, photo capture, upload, private image library and deletion UI.
- Camera video capture, video playback, compression, upload progress/retry, public feed publishing and moderation remain outstanding.
- See [Stage 3 Media](STAGE_3_MEDIA.md).

## Stage 4 — Social graph foundation — PARTIALLY IMPLEMENTED
- Username search and follow actions.
- Follow relationships with pending requests for accounts marked private.
- Inbox UI to accept or decline follow requests.
- Profile privacy toggle, follow approval, follower/following counts and account blocking are implemented. Private-content authorization, mutes and moderator review of submitted reports remain outstanding.
- Likes, comments, replies, saves, shares, reposts and notifications remain outstanding.
- See [Stage 4 Social Graph](STAGE_4_SOCIAL.md).

## Stage 5 — Messaging foundation — TEXT CHAT IMPLEMENTED; TESTING PENDING
- Conversation, participant and message tables created with RLS and indexes.
- Direct chat creation, username search from Inbox, text message send/list UI and five-second refresh polling added.
- Block relationships are checked by private database helpers when participants are added and messages are sent.
- No end-to-end encryption, attachments, voice notes, read receipts, typing indicators, push notifications or realtime subscription yet.
- Android and cross-account authorization tests remain outstanding.

## Stage 6 — Feed, Stories and creator tools
- Public feed with pagination and visibility rules.
- Stories, private stories and highlights.
- Editing tools, sounds, playlists, discovery and creator analytics.

## Stage 7 — Safety and reliability
- Moderation dashboard, reporting and appeals.
- Rate limits, anti-spam, abuse monitoring.
- Data export/deletion and backup/restore tests.
- Security, accessibility and low-end Android testing.

## Stage 8 — Premium and advanced features
- Subscription entitlements and launch promotions.
- AI tools only after cost, privacy and quota review.
- Message Rescue limited to user-owned content lawfully retained in FLUIXX storage/backups.
- Best-effort capture alerts and call consent UX within OS capabilities.
- Voice/video calls, maps and livestreaming after feasibility and cost tests.

## Stage 9 — Release readiness
- Closed Android testing and device/network testing.
- Privacy policy, terms, community guidelines and support process.
- Store listing, release checklist and cost monitoring.

## Zero-budget guardrails
- Never commit API secrets, service-role keys, signing keys or passwords.
- Do not promise unlimited AI, storage, video, calls or livestreaming.
- Set upload limits, quotas and rate limits.
- Prefer on-device processing and open-source tools.
- Explain any paid service cost and get explicit approval before enabling it.
