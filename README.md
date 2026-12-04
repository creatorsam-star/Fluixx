# FLUIXX

**Connect. Create. Share. Experience.**

FLUIXX is a planned mobile-first social platform combining ephemeral messaging and stories, short-form video discovery, creator tools, and optional AI-powered features.

> **Project status:** Stage 0 planning is complete. Stage 1's Expo app scaffold passes GitHub Actions dependency installation, Expo Doctor (21/21), and TypeScript validation. Stage 2's initial sign-in/sign-up screen, Supabase client wiring, profile helpers, and RLS migration are committed. Backend connection and Android device checks are still pending. No paid services or infrastructure are assumed.

## Product principles
- Build Android first, then expand to iOS and web.
- Prioritise free and open-source tools because the project has a **$0 startup budget**.
- Keep the free social experience useful; premium features are optional.
- Do not pay users or offer creator cash-outs at initial launch.
- Make privacy, consent, safety, accessibility, and low-data usage core requirements.
- Be transparent about free-tier limits and any feature that cannot be guaranteed by mobile operating systems.

## Planned product areas
- Accounts, profiles, friends, follows, discovery, and search.
- Camera, photos, short and long videos, drafts, editing, sounds, and uploads.
- Vertical swipe video feed with likes, comments, replies, shares, saves, reposts, and playlists.
- Stories, private stories, highlights, and Memories.
- Direct and group chat, voice notes, voice calls, and video calls.
- Optional location sharing and map experiences with privacy controls.
- AI assistant and optional AI tools for captions, translation, photo/video editing, avatars, and generation.
- Premium subscription and launch promotion management.
- Admin, moderation, reporting, account safety, and analytics.

## Premium and launch offer
- Standard Premium price: **US$2 per month** (final payment availability and local pricing must be checked before launch).
- First 5 qualifying users: Premium free for life.
- Next 10 qualifying users: Premium free for one month.
- To qualify, users must register and use the app during its first month. The app must define and enforce a fair, fraud-resistant meaning of "use" before launch.
- Premium is planned to include AI features and the advanced privacy/voice features described in the product specification.

## Initial monetisation policy
At initial launch, users do **not** earn money from views, likes, followers, gifts, referrals, or livestreams. There will be no creator payout or withdrawal system at launch. The platform may earn subscription revenue from Premium.

## Important technical and safety notes
- Message recovery can restore only content that FLUIXX still lawfully retains in the user's own account storage or backups. It cannot guarantee recovery of permanently erased data or bypass another person's deletion choice.
- Screenshot and screen-recording alerts/consent prompts depend on what Android and iOS expose to apps. External cameras and some system-level capture methods cannot be reliably detected or blocked. The UI must never promise perfect prevention.
- Private messages and calls need a clear security design. End-to-end encryption must not be claimed until implemented and independently tested.
- AI generation, video storage, livestreaming, calls, and large-scale media delivery can exceed free service quotas. Prototype with limits and disclose costs before enabling expensive features.
- Use licensed, user-provided, or otherwise permitted music and media.

## Development approach
Work in small, testable milestones. Stage 1 currently has a GitHub Actions workflow for dependency checks, Expo Doctor, and TypeScript. Once those checks pass and Android navigation is verified, proceed to identity, profiles, and authentication. Do not introduce paid infrastructure without explicitly reviewing the cost and getting approval.

See [Product specification](docs/PRODUCT_SPEC.md), [Stage 0 foundation and decision register](docs/STAGE_0_FOUNDATION.md), [Stage 1 app foundation](docs/STAGE_1_APP_FOUNDATION.md), and [Build roadmap](docs/ROADMAP.md).
