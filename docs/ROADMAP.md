# FLUIXX Build Roadmap

This roadmap is designed around a **$0 startup budget**. Free tiers are for development and small tests, not a guarantee of free operation at scale.

## Stage 0 — Product and risk foundation — COMPLETE
- Product vision, principles, Android-first direction, and $0 budget guardrails documented.
- MVP scope and deferred-feature priorities defined.
- Premium target, launch promotion rules, and no-creator-payout policy documented.
- Privacy, data-handling, age-safety, moderation, and feature-risk baselines documented.
- See [Stage 0 Foundation](STAGE_0_FOUNDATION.md).

## Stage 1 — App foundation — IMPLEMENTED; AUTOMATED CHECKS PASSED
- Expo / React Native TypeScript project manifest and configuration added.
- Expo Router navigation and Home, Discover, Create, Inbox, and Profile screens added.
- FLUIXX visual theme and Android app identifiers added.
- Environment-variable example and Git secret/build ignore rules added.
- GitHub Actions dependency checks, Expo Doctor, and TypeScript validation passed.
- Android device launch and tab verification remain outstanding.
- See [Stage 1 App Foundation](STAGE_1_APP_FOUNDATION.md).

## Stage 2 — Identity and profiles — BACKEND FOUNDATION IMPLEMENTED
- Dedicated FLUIXX Supabase project created separately from OmniBiz.
- Profiles table, username constraints, and row-level security applied.
- Supabase client uses the public publishable key; no service-role key is in the app.
- Email/password sign-up, sign-in, password-reset request, session restoration, and profile onboarding/edit UI added.
- Email confirmation and password recovery deep-link completion, real-device email tests, and cross-account authorization tests remain outstanding.
- Private-account/follow-approval controls remain disabled until their full policies exist.
- See [Stage 2 Identity](STAGE_2_IDENTITY.md).

## Stage 3 — Media MVP — PRIVATE STORAGE FOUNDATION IMPLEMENTED
- Private `user-media` Storage bucket created with a 25 MiB per-file cap and image/video MIME allowlist.
- Owner-folder Storage policies and owner-only media metadata table with RLS applied.
- Upload, list, temporary signed URL, and delete helpers added.
- Native camera/gallery picker, upload progress/retry, compression, drafts, feed publishing, and pagination remain to implement and test.
- Public media delivery is intentionally not enabled.
- See [Stage 3 Media](STAGE_3_MEDIA.md).

## Stage 4 — Interactions and messaging
- Likes, comments, replies, saves, shares.
- Direct text chat and group messaging.
- Voice notes after storage, permission, and retention design.
- Notifications with user controls.

## Stage 5 — Stories and creator tools
- Stories and highlights.
- Editing tools, sounds, playlists, and discovery.
- Creator profile and non-monetary analytics.

## Stage 6 — Safety and reliability
- Moderation dashboard and appeals.
- Rate limits, anti-spam, abuse monitoring.
- Data export/deletion and backup/restore tests.
- Security review and accessibility testing.

## Stage 7 — Premium and advanced features
- Subscription entitlements and launch promotions.
- AI features only after cost, privacy, and quota review.
- Message Rescue with explicit retention boundaries.
- Best-effort recording alerts/consent UX based on OS capabilities.
- Calls, livestreaming, maps, and advanced media features after feasibility tests.

## Stage 8 — Release readiness
- Closed Android testing.
- Performance and network testing on low-end devices.
- Privacy policy, terms, community guidelines, support process.
- Store listing and release checklist.
- Monitor infrastructure costs before widening access.

## Zero-budget guardrails
- Never place API keys, service-role keys, signing keys, or passwords in source control.
- Do not promise unlimited AI, storage, video, calls, or livestreaming.
- Set upload limits, file-size limits, quotas, and rate limits.
- Prefer local/on-device processing and open-source tools when practical.
- Before enabling any paid service, explain the expected cost and obtain explicit approval.
