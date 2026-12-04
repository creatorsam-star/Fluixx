# FLUIXX Product Specification

## 1. Product vision

Create a mobile-first social app that combines the expressive camera and disappearing-content feel of Snapchat with TikTok-style short-video creation and discovery, while adding carefully scoped AI and privacy tools.

## 2. User roles

- **Guest:** Can view public landing/onboarding screens only.
- **Registered user:** Can use core social, messaging, profile, and content features.
- **Premium subscriber:** Receives paid premium entitlements.
- **Moderator:** Reviews reports and enforces community rules.
- **Administrator:** Manages platform configuration, users, safety, subscriptions, and operational metrics.

Use role-based access control. Never trust a role or subscription flag supplied only by the mobile client.

## 3. Core free experience

### Accounts and profiles
- Email/phone registration and verification, login/logout, password reset.
- Unique username, display name, avatar, bio, privacy settings.
- Public/private account options, block, mute, report, and account deletion.
- Session/device management and optional two-factor authentication.

### Social graph
- Follow/unfollow, friend requests, suggested accounts, mutual connections.
- Search for users and public content.
- User-controlled contact discovery; do not upload address books without explicit consent.

### Camera and media
- Capture or select photos and videos.
- Drafts, trim/crop, cover selection, captions, hashtags, mentions, and audience controls.
- Upload progress, retry, compression, and quality selection.
- Use permitted audio and licensed media only.

### Short-video feed
- Full-screen vertical feed, swipe navigation, autoplay controls, pause/play.
- Like, comment, reply, share, save, repost, follow, report.
- Personalised ranking with a chronological/following option and reset controls.
- Data Saver, autoplay preferences, and accessibility captions.

### Stories and memories
- Stories with configurable audience and expiry.
- Private stories, story replies/reactions, highlights.
- Memories for the user's own saved media, with export and deletion controls.

### Messaging and calls
- One-to-one and group text chat.
- Voice notes with pause/resume, preview, playback speed, delete-before-send, and optional transcription.
- Voice/video calls, mute/camera controls, call permissions, and abuse reporting.
- Message retention and disappearing-message behaviour must be explicit and understandable.

### Discovery
- Search, trending topics, sounds, creator pages, hashtags, and topic controls.
- Recommendation controls: not interested, hide creator, reset recommendations.

## 4. Premium plan

- Price target: **US$2/month**, subject to payment-provider fees, regional availability, taxes, and final pricing validation.
- Premium features planned: AI assistant, AI captions/translations, AI photo/video editing and generation (where affordable), AI avatars/stickers, enhanced voice-note tools, advanced privacy tools, expanded personal storage, premium themes, and advanced personal analytics.
- The deleted-message recovery feature is called **Message Rescue**. It can restore only the user's own content that remains in FLUIXX-controlled retention or backups. It cannot recover data that no longer exists or override another user's deletion/privacy choice.
- Screen-recording and screenshot alerts, including call recording-consent prompts, are best-effort. Mobile operating systems do not expose every capture method. The app must explain platform limitations and must not promise universal blocking or detection.
- Premium must not be required for essential account security, reporting, blocking, or basic privacy controls.

## 5. Launch promotion

- First 5 qualifying users: Premium free for life.
- Next 10 qualifying users: Premium free for one month.
- Eligibility window: first calendar month after public launch.
- Qualifying users must register and complete a meaningful first-use action during the window. The exact action and anti-abuse rules must be published before launch.
- Promotions are assigned once per verified person/account under fair, transparent rules. Do not silently revoke a valid lifetime award.
- All other users: $2/month for Premium.

## 6. Monetisation at initial launch

No user or creator payouts at launch:
- No payment for views, likes, followers, watch time, referrals, or livestreams.
- No cash-convertible gifts.
- No creator withdrawal or earnings dashboard.
- Platform revenue may come from Premium subscriptions. Advertising can be considered later with clear controls and disclosure.

## 7. Safety, privacy, and trust

- Age-appropriate onboarding and applicable age safeguards.
- Report, block, mute, moderation queue, appeals, and rate limits.
- Anti-spam, bot/duplicate-account detection, and suspicious-login alerts.
- Data minimisation, export/delete workflows, retention schedule, and secure backups.
- Private location sharing is opt-in, off by default, and easy to stop.
- Clearly label AI-generated or AI-altered content where appropriate.
- Do not claim end-to-end encryption until the implementation is complete and independently reviewed.
- Never expose private messages, contacts, location, or account data in public APIs.

## 8. Admin console

- User and account status management.
- Content reports and moderation decisions.
- Subscription and promotional-entitlement status.
- Abuse and security events.
- Aggregate product analytics.
- Storage/bandwidth/AI usage monitoring and quota alerts.
- Audit log for privileged actions.

## 9. Non-functional requirements

- Android-first, with iOS/web considered after a stable MVP.
- Low-data mode and media compression.
- Responsive UI, accessible text sizing, captions, and screen-reader labels.
- Secure authentication and server-side authorisation.
- Observability without collecting unnecessary personal data.
- Graceful handling of poor network conditions.
- Backups and recovery tested before launch.
- Free-tier quotas and operational costs visible to the owner.

## 10. MVP boundaries

The first usable MVP should focus on:
1. Sign-up/login and profile.
2. Follow/friend relationships.
3. Upload a photo or short video.
4. A simple vertical feed.
5. Likes and comments.
6. Basic direct text chat.
7. Report/block tools.
8. Admin moderation basics.

Stories, calls, advanced AI, Message Rescue, screen-recording consent, livestreaming, maps, and subscriptions should be staged after the MVP foundations are tested. Some features require paid-scale infrastructure and cannot be promised at $0 for unlimited users.
