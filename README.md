# FLUIXX

**Connect. Create. Share. Experience.**

FLUIXX is an Android-first social app in development, combining short-form video discovery, stories, ephemeral messaging, creator tools and optional AI features.

> **Current status:** Product foundation, Expo app scaffold, Supabase authentication/profile foundation, private media storage, media picker/library, account discovery, follow requests, private-profile toggle and account blocking are implemented in the repository. Automated Expo Doctor and TypeScript checks have passed for the implemented app/social features. Android device testing, live email-link verification and cross-account security tests remain outstanding. FLUIXX is not ready for public release.

## Product principles
- Android first, then iOS and web.
- Prioritise free and open-source tools because the project has a **$0 startup budget**.
- Keep core social and safety features free; Premium is optional.
- No creator cash-outs or view/like/follower payouts at initial launch.
- Privacy, consent, moderation, accessibility and low-data usage are core requirements.
- Be transparent about free-tier limits. Do not promise unlimited AI, media, calls or livestreaming.

## Implemented foundations
- Expo / React Native / TypeScript app scaffold and tab navigation.
- Supabase email/password sign-up, sign-in and password-reset flow foundation.
- Profile creation/editing, private-account setting and follower/following counts.
- Username discovery, follow actions, follow-request approval and decline.
- Account blocking and follow-interaction protection.
- Private media bucket with owner-scoped access, 25 MiB per-file limit, gallery selection, photo capture, private media library, delete controls, and native video editing (trim, crop, cover selection, filters, adjustments, speed, text, stickers and drawing).
- GitHub Actions for Expo Doctor and TypeScript validation.

## Planned product areas
- Public/follower video-photo feed, 24-hour Stories, likes/comments and basic creator insights are implemented; close-friends lists, highlights and Memories remain planned.
- Likes, comments, replies, shares, saves, reposts, playlists and trending discovery.
- Direct and group chat, attachments and voice notes are implemented at code level; read receipts, typing indicators, voice/video calls remain planned.
- Creator profiles, analytics and moderation/admin tools.
- Optional location sharing and maps with privacy controls.
- AI assistant and optional AI tools for captions, translation, photo/video editing, avatars and generation.
- Premium subscription and launch promotion management.

## Premium and launch offer
- Planned Premium price: **US$2 per month**, subject to payment gateway support, taxes, fees and local pricing.
- First 5 qualifying users: Premium free for life.
- Next 10 qualifying users: Premium free for one month.
- Publish a clear, fair and fraud-resistant qualification rule before launch.
- Core safety and basic privacy protections must remain free.

## Initial monetisation policy
At initial launch, users do not earn money from views, likes, followers, gifts, referrals or livestreams. There is no creator payout or withdrawal system at launch.

## Current known gaps
- Multi-clip timeline editing, true duet/stitch composition, live streaming, voice/video calls, AR lenses, maps/location sharing, highlights, reposts/playlists, end-to-end encryption and advanced AI generation are not complete.
- The current feed is a chronological foundation, not a production-grade personalized For You recommendation system.
- Chat video playback and Realtime updates have been added in code but require Android two-account verification.

## Technical and safety notes
- Message Rescue can restore only content FLUIXX still lawfully retains in the user's own account storage or backups.
- Screenshot/screen-recording alerts depend on OS capabilities; they cannot guarantee detection or prevention of every capture.
- Do not claim end-to-end encryption until implemented and independently tested.
- Video delivery, AI generation, livestreaming, calls and large-scale storage can exceed free service quotas.
- Use licensed, user-provided or otherwise permitted music and media.

## Development and testing
Work in small, testable milestones. Do not enable paid infrastructure without reviewing its cost and getting explicit approval. Complete the manual Android, email-link and two-account security checks before public release.

- [Product specification](docs/PRODUCT_SPEC.md)
- [Stage 0 foundation](docs/STAGE_0_FOUNDATION.md)
- [Stage 1 app foundation](docs/STAGE_1_APP_FOUNDATION.md)
- [Stage 2 identity](docs/STAGE_2_IDENTITY.md)
- [Stage 3 media](docs/STAGE_3_MEDIA.md)
- [Stage 4 social graph](docs/STAGE_4_SOCIAL.md)
- [Android and security testing checklist](docs/TESTING_CHECKLIST.md)
- [Android, email and push setup](docs/ANDROID_EMAIL_PUSH_SETUP.md)
- [Stage 8 Premium](docs/STAGE_8_PREMIUM.md)
- [Build roadmap](docs/ROADMAP.md)
- [Advanced feature status and security/performance test plan](docs/ADVANCED_FEATURES_STATUS.md)


## December 2026 feature foundation update
- Added database schema for feed interaction signals (impressions, watch time, likes, comments, shares, follows, not-interested and completion), saved posts, remix attribution and private creator daily metric reads.
- These are backend foundations only. A trusted server-side aggregation job is still required to populate creator metrics, and the client feed still needs ranking integration.
- Duets/stitching require a complete editor and derivative publishing workflow; the remix attribution column alone is not a finished feature.
- Native video editing is integrated through the MIT-licensed `@dahab-tech/react-native-media-editor` package. It requires a rebuilt development/preview APK (it does not run in Expo Go). Multi-clip composition is still not implemented.
- End-to-end encryption is not implemented. Do not describe direct messages as E2EE; a reviewed protocol, key lifecycle, multi-device design, recovery policy and migration plan are required before making that claim.
- Apply the new migration to the connected Supabase project before using its tables. It has not been applied or verified against the live database in this repository update.
