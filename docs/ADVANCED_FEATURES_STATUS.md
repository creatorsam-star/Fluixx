# Advanced features and release-readiness status

This document separates implemented foundations from features that must not be advertised as complete until their runtime and security tests pass.

## Implemented in this milestone

- Duet/stitch response capture route: plays the original video above a live camera preview, records a response (up to 60 seconds), uploads it to the signed-in user's private media storage, and publishes a post linked to the original through `posts.remix_of`.
- Feed shows Duet and Stitch actions only on video posts.
- Native video editor is mounted in the Create screen and uses the native editor for trimming, crop, cover, filters, adjustments, speed, text, stickers and drawing. Exports are compressed before upload and still obey the 25 MiB file cap.
- Supabase performance remediation: indexes added for 13 foreign keys; moderator RLS predicates use scalar subqueries; overlapping report SELECT policies were consolidated.
- CI now includes a client-source secret scan and a production dependency audit. A transitive `decode-uri-component` denial-of-service fix is pinned through npm overrides.
- Supabase call-session and live-room database primitives now exist with RLS, participant/host policies, and supporting indexes. These are schema foundations only; no media transport or call UI is active yet.

### Duet/stitch limitation

The current response recorder saves a separate response video with attribution. It does **not** yet render the original and response into one split-screen video, mix the original soundtrack, or concatenate a selected source segment and response into one final file. Those require a native multi-track compositor on Android and iOS. Do not market this as finished TikTok-style compositing.

## Not yet implemented

### Snapchat AR lenses
A true lens system needs real-time face landmark tracking, a GPU/rendering pipeline, effect assets, device-specific performance tuning, and camera privacy controls. Basic stickers or static overlays are not AR face lenses. Do not expose a fake lens toggle as a working feature.

### Voice/video calls and live streaming
Transport foundation now uses the LiveKit React Native SDK and a deployed `livekit-token` Supabase Edge Function. The function validates the signed-in user, checks call participants or live-room host/member status, and issues a 10-minute room token with publish permissions scoped to the role. The app has call initiation controls, a LiveKit room screen, and a Go Live flow. Native media still requires a configured LiveKit server. Set `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` as Supabase Edge Function secrets; never put these values in the app or GitHub. Until those secrets point to a real LiveKit server, the function deliberately returns a setup error and calls/live streams cannot connect. Incoming-call notification/acceptance flow, call lifecycle cleanup, background call handling, and physical-device verification remain outstanding. Cloud media relay or self-hosting needs infrastructure and may incur cost; no paid service has been enabled.

### End-to-end encrypted messaging
Current FLUIXX chat is not E2EE. A safe implementation requires a reviewed protocol (for example, Matrix Olm/Megolm or MLS), per-device identity keys, authenticated key exchange, device verification, key rotation/recovery, encrypted attachments, and migration away from plaintext message bodies. Push notifications must not leak plaintext. Do not roll custom cryptography or display an E2EE badge until independently reviewed and tested.

### Advanced AI
No AI provider key or on-device model is configured. Keep AI optional and privacy-preserving. The zero-budget path is local/on-device inference where practical; remote model calls require an explicit provider, quotas, and cost review. Never send private chats or media to a model without informed opt-in.

## Security and performance verification

### Automated checks
- Expo Doctor
- TypeScript strict typecheck
- Client-source scan for service-role/secret keys and private-key material
- Production dependency vulnerability audit (`npm audit --omit=dev --audit-level=high`)

### Supabase audit snapshot (2026-12-05)
- Security advisor: the previously reported public SECURITY DEFINER function exposure warnings had been removed. Remaining warning: Auth leaked-password protection is disabled; enable it in Supabase Auth settings.
- Performance advisor before remediation found 13 unindexed foreign keys and three RLS initialization-plan warnings. The migration in this branch adds those indexes, rewrites the flagged moderator predicates, and combines overlapping report SELECT policies. Call/live-room foundation tables were added with RLS; a follow-up policy migration removed duplicate INSERT policies and indexed the call conversation foreign key.
- Follow-up advisor: the unindexed-FK and RLS-initplan warnings were cleared. Remaining INFO notices are unused indexes; this is expected on an almost-empty project and should be reassessed after representative traffic exists.

### Required before public release
- Two-account and two-device tests for calls, messaging, private accounts, blocks, stories, close friends, and media access.
- LiveKit server setup, token issuance with configured secrets, incoming-call alert/acceptance, and call cleanup.
- RLS negative tests proving one user cannot read another user's private media, messages, receipts, keys, or call rooms.
- E2EE cryptographic review, device-change/recovery tests, and attachment encryption tests.
- Android low/mid/high-tier device tests, network-loss/reconnect tests, thermal/battery checks, memory profiling during long feeds, and video export stress tests.
- Load tests for feed, Realtime chat, media upload/download, and live rooms with realistic concurrency.
- Accessibility, moderation-abuse, rate-limit, backup/restore, and incident-response drills.

Passing static CI and Supabase advisors is not a penetration test, a load test, or proof of device-level correctness.


## LiveKit setup blocker

The `livekit-token` Edge Function is deployed with JWT verification enabled. Configure the three LiveKit secrets in Supabase Edge Function secrets before testing media. A LiveKit Cloud project or a self-hosted LiveKit server is required; a self-hosted server still needs a reachable host, UDP/TCP networking, TLS, and TURN for reliable mobile connectivity. No paid plan or server was activated by this implementation.
