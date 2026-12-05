# FLUIXX Build Roadmap

FLUIXX is being built Android-first with a **$0 startup budget**. Free-tier services support development and small tests only; they do not guarantee free operation at scale.

## Stage 0 — Product and risk foundation — COMPLETE
- Product vision, MVP, feature scope, Premium concept, no-creator-payout launch policy, privacy and safety baseline.
- See [Stage 0](STAGE_0_FOUNDATION.md).

## Stage 1 — App foundation — IMPLEMENTED; CI PASSED
- Expo SDK 57 / React Native / TypeScript app, tab navigation, app configuration and GitHub Actions validation.
- Device launch and navigation still require Android testing.

## Stage 2 — Identity and profiles — FOUNDATION IMPLEMENTED
- Dedicated FLUIXX Supabase project, email/password auth, profile onboarding/editing, private-account follow requests, block and report foundations.
- Manual Supabase redirect allowlist and real-device email/password-reset tests remain.

## Stage 3 — Media — PRIVATE LIBRARY AND CONTENT MEDIA IMPLEMENTED
- Private image/video library, upload/delete, camera/gallery selection, signed private media access, posts/Stories publishing and Expo Video playback components.
- Video capture/compression, upload progress/retry and Android runtime verification remain.

## Stage 4 — Social graph — CORE FOUNDATIONS IMPLEMENTED
- Search, follow requests, followers/following, blocking/unblocking and user reports.
- Mute controls and additional creator interactions remain; report review is handled in Stage 7.

## Stage 5 — Messaging — IMPLEMENTED; DEVICE TESTING PENDING
- Direct/group conversations, text, image/video attachments, voice notes, realtime/poll fallback and chat push sender.
- Not end-to-end encrypted. Read receipts, typing indicators and device verification remain.

## Stage 6 — Feed, Stories and Creator Studio — CORE IMPLEMENTED
- Feed, Stories with 24-hour expiry, full-screen Story viewer, likes, comments, media playback and basic creator insights/settings.
- Close-friends lists, highlights, replies, saves, reposts, playlists, ranking/pagination and full moderation remain.

## Stage 7 — Safety and reliability — IMPLEMENTATION COMPLETE; DEVICE ACCEPTANCE PENDING
- In-app notifications for follows/likes/comments, private notification access and mark-read controls.
- Database write throttles for posts, comments, messages, follows and reports.
- Report submission, trusted staff moderation queue and audit trail.
- Account data export and permanent account deletion.
- Social mutation RPC security hardened; Supabase security advisor returned zero findings.
- Remaining external validation: assign the first moderator, test export/deletion with test accounts, verify rate limits and RLS with two accounts, configure/test push delivery and complete Android device acceptance.
- Advanced appeals, account suspension/content-takedown workflows and full anti-spam monitoring are later hardening tasks.
- See [Stage 7](STAGE_7_SAFETY_RELIABILITY.md) and [staff setup](STAFF_SETUP.md).

## Stage 8 — Premium foundation — CORE ENTITLEMENTS IMPLEMENTED; BILLING NOT ACTIVE
- Secure Premium entitlement table with owner-only reads and no client-side entitlement writes.
- Server-side launch reward claim: first 5 eligible accounts receive lifetime Premium; next 10 receive one month. Claims are serialized to prevent concurrent over-awards.
- Eligibility requires verified email, completed username/display name and a meaningful social action. One claim per account.
- Premium screen shows current entitlement and launch offer; planned price is US$2/month, but no payment gateway or paid subscription has been enabled.
- Promotion remains closed until the project owner configures the launch window in the private database config.
- AI features only after cost/privacy/quota review. Message Rescue only for the user's own content lawfully retained by FLUIXX. Screenshot alerts are best-effort and OS-limited. Calls, maps and livestreaming need separate feasibility and cost work.
- See [Stage 8](STAGE_8_PREMIUM.md) and [launch setup](PREMIUM_LAUNCH_SETUP.md).

## Stage 9 — Release readiness — NOT STARTED
- Closed Android testing, privacy policy, terms, community guidelines, support process, store listing and cost monitoring.

## Zero-budget guardrails
- Never commit service-role/secret keys, signing keys or passwords.
- Do not promise unlimited AI, storage, video, calls or livestreaming.
- Enforce quotas and upload/rate limits.
- Prefer free/open-source tooling and on-device processing where feasible.
- Get explicit approval before enabling any paid service.
