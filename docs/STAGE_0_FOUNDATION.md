# FLUIXX Stage 0 — Product Foundation & Decision Register

**Status: COMPLETE — baseline approved for Stage 1 planning**  
**Budget: US$0 startup funds. Launch direction: Android-first.**

This document records the planning baseline. It does not mean the app has been implemented, legally reviewed, or security-tested.

## 1. Product definition
FLUIXX combines Snapchat-inspired camera, friends, ephemeral messaging and stories with TikTok-inspired vertical video, discovery and creator tools, plus carefully scoped AI and privacy features.

**Slogan:** Connect. Create. Share. Experience.

## 2. Product principles
1. Build Android first; consider iOS and web after a stable Android MVP.
2. Keep the core social experience useful without paying.
3. Prioritise free/open-source tools and local/on-device processing.
4. No paid infrastructure, API, or subscription dependency without explaining its cost and obtaining approval.
5. Never promise unlimited storage, AI generation, video delivery, calls, or livestreaming on a zero budget.
6. Make privacy, consent, safety, accessibility, and low-data usage foundational.
7. Never claim a feature is complete until implemented and tested.

## 3. Launch MVP
### Required
- Registration, login/logout, password reset, and basic verification.
- Profile, username, avatar, bio, and privacy settings.
- Follow/unfollow or friend relationship foundation.
- Photo and short-video upload with progress, retry, and size limits.
- Basic vertical feed with pagination.
- Likes and comments.
- Basic one-to-one text messaging.
- Block, report, and basic moderation workflow.
- Basic admin controls for reports and account actions.
- Account deletion request and documented data-retention approach.
- Community rules, privacy notice, and terms before public release.

### Deferred beyond the first MVP
Stories, streaks, Memories, group chat, voice/video calls, advanced editing, livestreaming, maps, AI generation, Message Rescue, recording alerts, subscriptions, and creator payouts. These remain later milestones and require feasibility, safety, and cost reviews.

## 4. Feature priorities
| Priority | Features | Timing |
|---|---|---|
| P0 | Accounts, profiles, basic feed, uploads, likes/comments, text chat, block/report | MVP |
| P1 | Stories, saved media, better editing, notifications, group chat, voice notes | After MVP stability |
| P2 | Calls, livestreaming, advanced creator tools, maps, advanced AI | After technical and cost tests |
| P3 | Premium, Message Rescue, advanced privacy tools, recording alerts | After privacy, retention, platform and payment review |

## 5. Premium and launch promotion
- Target price: **US$2/month**, subject to provider availability, fees, taxes, currency conversion, store rules, and final validation.
- First 5 qualifying users: Premium free for life.
- Next 10 qualifying users: Premium free for one month.
- Promotion window: first calendar month after public launch.
- Proposed qualifying rule: account verified, profile completed, and at least one meaningful social action completed (for example, publish an allowed post or follow another account and interact). Publish the final rule and ordering before the promotion starts.
- Apply proportionate anti-abuse checks. Do not silently revoke a valid lifetime award.
- No creator earnings, cash gifts, referral payouts, view-based payments, or withdrawal system at initial launch.
- Essential security, blocking, reporting, and basic privacy settings remain free.

## 6. Privacy and data handling
- Collect only data needed for a feature the user chooses.
- Before launch, maintain a data inventory recording each field, purpose, access role, storage location, retention period, and deletion path.
- Location sharing is off by default, opt-in, visible, and easy to stop.
- Contact discovery is optional; never upload an address book without clear permission.
- Private content must not be exposed through public URLs or unauthorised APIs.
- Define retention and deletion for messages, stories, media, logs, backups, and reports before implementing them.
- Provide account deletion and explain any temporary or legally required retention.
- Do not claim end-to-end encryption until correctly implemented and independently reviewed.
- Do not use private content to train AI models without separate, informed, optional consent.

## 7. Safety and moderation
- Publish community guidelines and prohibited-content rules before public launch.
- Provide report, block, and mute controls; moderator queue, action reasons, escalation, and appeal path.
- Add rate limits and abuse controls for sign-up, messaging, comments, follows, and uploads.
- Establish procedures for impersonation, harassment, spam, threats, non-consensual intimate content, child-safety reports, and urgent safety concerns.
- Minimum age baseline: **at least 13, or higher where local law, platform rules, or launch-market requirements demand**. Review age assurance and child-safety obligations before launch; this is not legal advice.
- Restrict moderator access to authorised staff and audit privileged actions.

## 8. Feature feasibility register
| Feature | Constraint |
|---|---|
| Message Rescue | Restore only the user's own content still retained in FLUIXX storage/backups. Cannot recover permanently erased data or override another user's deletion choice. |
| Screenshot/recording alerts | Best-effort only; OS capabilities differ and external recording may evade detection. Never promise perfect detection or blocking. |
| AI generation/editing | May require paid compute/APIs. Use local/free options and quotas; defer costly features until approved. |
| Video feed/uploads | Storage, bandwidth, transcoding, and delivery cost money at scale. Enforce duration, size, quality, and usage limits. |
| Calls | Real-time infrastructure may incur costs; prototype and measure first. |
| Livestreaming | High bandwidth and moderation burden; not MVP scope. |
| Music/sounds | Use licensed, user-provided, or otherwise permitted audio. |
| Premium payments | Verify provider support, app-store rules, taxes, refunds, and fees before enabling. |

## 9. Initial technical direction
- Mobile framework: **Expo + React Native + TypeScript**.
- Source control: owner's GitHub repository.
- First test target: Android.
- Backend/database/storage provider: **not yet selected**. Compare free-tier limits, security rules, exportability, and likely costs before choosing.
- Keep secrets in environment configuration/provider secret stores, never Git commits.
- Enforce roles, moderation, and subscription entitlements server-side; never trust client-supplied admin or Premium flags.
- Keep backend interfaces modular to reduce vendor lock-in.

## 10. Zero-budget guardrails
- Free tiers support development and small tests, not guaranteed production at scale.
- Set upload limits, storage quotas, rate limits, and AI usage limits.
- Track storage, bandwidth, database, notification, and compute usage.
- Prefer on-device processing and open-source tools where practical.
- Explain pricing, quotas, payment requirements, and likely costs before enabling paid services; obtain approval.
- If a feature cannot operate safely within free limits, defer it instead of creating an unexpected bill.

## 11. Stage 0 exit checklist
- [x] Product vision, slogan, Android-first direction, and $0 budget documented.
- [x] MVP scope and deferred-feature priorities defined.
- [x] Premium target, launch promotions, and no-creator-payout policy documented.
- [x] Privacy, data-handling, retention, and deletion principles documented.
- [x] Age-safety and moderation baseline documented.
- [x] High-risk feature limitations documented.
- [x] Initial technical direction recorded; backend intentionally remains undecided.
- [x] GitHub secret-handling and zero-budget guardrails documented.

## 12. Stage 1 entry conditions
Stage 1 can begin with the Expo/React Native app shell, navigation, design system, safe environment configuration, and Android smoke test. Do not connect production user data, payments, AI services, or paid infrastructure during the initial scaffold.

**Stage 0 is complete as a planning baseline.** Backend provider, exact upload limits, retention durations, payment provider, legal documents, and store compliance require evidence and must be resolved at the relevant implementation/release gate rather than guessed now.
