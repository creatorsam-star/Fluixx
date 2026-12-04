# FLUIXX Build Roadmap

This roadmap is designed around a **$0 startup budget**. Free tiers are for development and small tests, not a guarantee of free operation at scale.

## Stage 0 — Product and risk foundation — COMPLETE
- Product vision, principles, Android-first direction, and $0 budget guardrails documented.
- MVP scope and deferred-feature priorities defined.
- Premium target, launch promotion rules, and no-creator-payout policy documented.
- Privacy, data-handling, age-safety, moderation, and feature-risk baselines documented.
- Technical direction recorded; backend provider remains open pending free-tier/security comparison.
- See [Stage 0 Foundation](STAGE_0_FOUNDATION.md).
- **Exit result:** planning baseline complete; no functioning app has been built yet.

## Stage 1 — App foundation — SOURCE SCAFFOLD COMMITTED; DEVICE VALIDATION PENDING
- Expo / React Native TypeScript project manifest and configuration added.
- Expo Router root navigation and Home, Discover, Create, Inbox, and Profile screens added.
- Initial FLUIXX visual theme and Android app identifiers added.
- Environment-variable example and Git secret/build ignore rules added.
- Dependency installation, TypeScript check, and Android runtime/tab verification still need to be completed on a developer machine.
- See [Stage 1 App Foundation](STAGE_1_APP_FOUNDATION.md).

## Stage 2 — Identity and profiles
- Registration, login, verification, password reset.
- Profile creation/editing.
- Follow/friend relationships.
- Block/report and account settings.

## Stage 3 — Media MVP
- Photo/video selection and capture.
- Upload progress, retry, compression, and drafts.
- Server-side media metadata and access rules.
- Basic vertical feed and pagination.

## Stage 4 — Interactions and messaging
- Likes, comments, replies, saves, shares.
- Direct text chat.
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
