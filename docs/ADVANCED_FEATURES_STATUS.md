# Advanced features and release-readiness status

This document separates implemented foundations from features that must not be advertised as complete until their runtime and security tests pass.

## Implemented in this milestone

- Duet response capture route plays the original beside a live camera preview, records a response (up to 60 seconds), then uses the native multi-track compositor to render one 1080×1920 split-screen video with both audio tracks mixed at 50%. This depends on the pre-release `@projectyoked/expo-media-engine` native module and is not verified on physical devices.
- Stitch lets the creator choose a source start/end segment (up to 30 seconds), trims/compresses the source and response locally, concatenates them into one video with the native MediaToolkit engine, and publishes with original-post attribution. Native export remains unverified on physical devices.
- Feed shows Duet and Stitch actions only on video posts.
- Native video editor is mounted in the Create screen and uses the native editor for trimming, crop, cover, filters, adjustments, speed, text, stickers and drawing. Exports are compressed before upload and still obey the 25 MiB file cap.
- Supabase performance remediation: indexes added for 13 foreign keys; moderator RLS predicates use scalar subqueries; overlapping report SELECT policies were consolidated.
- CI now includes a client-source secret scan and a production dependency audit. A transitive `decode-uri-component` denial-of-service fix is pinned through npm overrides.
- Supabase call-session and live-room database primitives now exist with RLS, participant/host policies, and supporting indexes. These are schema foundations only; no media transport or call UI is active yet.

### Duet/stitch limitation

Stitch now renders one sequential video (first five seconds of source, then the response) on-device. It does not yet provide a user-selected source segment. Duet now attempts a split-screen 1080×1920 composition with a native multi-track engine and mixes both audio tracks. The compositor is an alpha release and must pass Android/iOS native build and physical-device tests before the feature is considered production-ready.

## Not yet implemented

### Snapchat AR lenses
The camera-effects screen uses on-device face tracking and landmark overlays, with selectable 2D effects/color treatments. It is not a Snapchat-grade 3D lens system: face-mesh deformation, animated 3D assets, occlusion, hand tracking, lens authoring/marketplace, and GPU performance tuning are not implemented. The native module requires a development build; Expo Go is not supported.

### Voice/video calls and live streaming
The app now has LiveKit React Native client integration, a deployed `livekit-token` Supabase Edge Function, call initiation from direct chats, incoming-call push notifications, an inbox answer/decline flow, call end-state updates, live-room creation, live discovery, viewer join/leave, and host end-broadcast controls. The token issuer validates the signed-in user and checks call participants or live-room host/member status before issuing a 10-minute scoped token. A database trigger now freezes call identity fields and enforces valid ringing/accepted/terminal state transitions; direct execution of the trigger function is revoked. Native media still requires a configured LiveKit server. Set `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` as Supabase Edge Function secrets; never put these values in the app or GitHub. Until those secrets point to a real LiveKit server, calls and live streams cannot connect. Push delivery, two-account call handoff, background/locked-screen behavior, network recovery, and physical-device verification remain outstanding. Cloud media relay or self-hosting needs infrastructure and may incur cost; no paid service has been enabled.

### End-to-end encrypted messaging
Current FLUIXX chat is not E2EE. A safe implementation requires a reviewed protocol (for example, Matrix Olm/Megolm or MLS), per-device identity keys, authenticated key exchange, device verification, key rotation/recovery, encrypted attachments, and migration away from plaintext message bodies. Push notifications must not leak plaintext. Do not roll custom cryptography or display an E2EE badge until independently reviewed and tested.

### Advanced AI
An optional FLUIXX AI Studio now uses `llama.rn`/llama.cpp with a compact 360M SmolLM2 instruction model for captions, hashtags, caption rewrites, video ideas, and creator plans. Inference is on-device; no API key or per-request cloud bill is needed. The model download is about 271 MB and needs free storage and data/Wi-Fi. The runtime supports Android API 23+ and iOS 16+, so Android 12 is within the supported OS range, but actual speed and memory fit still depend on the phone. This is a small model and is not equivalent to a large cloud model. Vision, speech transcription, recommendations, safety moderation, and advanced editing models remain outstanding. Never send private chats or media to a model without informed opt-in.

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
- LiveKit server setup with configured secrets, then two-account call and live-stream acceptance, call cleanup, reconnect, and background tests.
- Validate duet split-screen compositor and soundtrack mix on physical Android/iOS devices; add stitch source-segment selection.
- RLS negative tests proving one user cannot read another user's private media, messages, receipts, keys, or call rooms.
- E2EE cryptographic review, device-change/recovery tests, and attachment encryption tests.
- Android low/mid/high-tier device tests, network-loss/reconnect tests, thermal/battery checks, memory profiling during long feeds, and video export stress tests.
- Load tests for feed, Realtime chat, media upload/download, and live rooms with realistic concurrency.
- Accessibility, moderation-abuse, rate-limit, backup/restore, and incident-response drills.

Passing static CI and Supabase advisors is not a penetration test, a load test, or proof of device-level correctness.


## LiveKit setup blocker

The `livekit-token` and `send-call-push` Edge Functions are deployed with JWT verification enabled. Configure the three LiveKit secrets in Supabase Edge Function secrets before testing media. A LiveKit Cloud project or a self-hosted LiveKit server is required; a self-hosted server still needs a reachable host, UDP/TCP networking, TLS, and TURN for reliable mobile connectivity. No paid plan or server was activated by this implementation.


## Feature implementation notes (2026-12-05)

- Stitch uses the native `react-native-media-toolkit` AVFoundation/Media3 pipeline. It compresses the original segment and response locally before concatenation. Native export must be verified on physical Android and iOS devices, including mixed codecs, missing audio, orientation, and 25 MB limits.
- Face tracking uses `@rbayuokt/expo-face-vision` 0.1.x. Its release is pre-1.0; validate Android and iOS builds and device-specific camera orientation before shipping broadly.
- On-device AI uses `llama.rn` 0.12.9 and the SmolLM2-360M-Instruct Q4_K_M GGUF model. The first-run model download is approximately 271 MB. The app uses CPU inference by default for broader Android device compatibility; actual performance and available memory must be tested on the target phone.
- Chat E2EE remains deliberately disabled. The current chat still stores plaintext `body` values. A candidate community React Native libsignal wrapper is not an official Signal distribution, is AGPL-licensed, and requires the app to implement persistent identity/session/prekey stores; it has not passed independent review. Do not label chat encrypted until a supported, reviewed Signal/MLS integration and key lifecycle are complete.

- Duet composition currently uses `@projectyoked/expo-media-engine@1.0.0-alpha-4`; this is a pre-release native dependency and must be treated as unverified until EAS native builds and device exports pass.


## Release blockers — do not mark complete until resolved

1. **E2EE:** Not implemented. Messages are currently plaintext in Supabase. Do not label chats encrypted. Production E2EE needs a maintained, independently reviewed protocol implementation for React Native, device identity/key lifecycle, verification/recovery, encrypted attachments, metadata/push privacy, and independent security review. No unreviewed custom cryptography is acceptable.
2. **LiveKit server:** Client and token/push functions are present, but no LiveKit media server is provisioned and the three server secrets are not configured. This requires an owner-controlled LiveKit Cloud project or reachable self-hosted server; do not put credentials in source control or chat.
3. **Advanced 3D lenses:** Current feature is face-tracked 2D overlays, not full 3D mesh/occlusion AR. This requires a compatible native 3D face-tracking/rendering stack, assets, and device GPU validation.
4. **Device/security testing:** CI passing does not equal device validation or penetration testing. Required tests include two-account/two-device flows, RLS negative tests, media access isolation, call/live reconnect/background behavior, native editor/remix exports, camera orientation, memory/thermal/battery profiling, dependency and secret scans, and independent E2EE review.

No automated task can truthfully complete the owner-only server setup, acquire physical devices, or substitute for cryptographic review. These are release gates, not features to simulate in the UI.
