# Advanced features and release-readiness status

Last checked: 2026-12-05. This document is intentionally strict: code present is not the same as a feature verified on real devices.

## Working code foundations

- **Duet:** captures a response, crops both source and response into vertical panes, and attempts a 1080×1920 composite with mixed audio using a native alpha compositor.
- **Stitch:** lets the creator select a source segment (up to 30 seconds), records a response, trims/compresses both locally, concatenates them, and publishes with original-post attribution.
- **Video editor:** native trim, crop, cover, filters, adjustments, speed, text, stickers and drawing controls are wired into Create.
- **Face lenses:** on-device face tracking with tracked 2D glasses, crown, mustache and blush overlays plus color treatments.
- **Calls/live:** LiveKit client screens, call lifecycle, incoming call push, live-room flows and an authenticated token-issuing Edge Function are implemented.
- **AI Studio:** local llama.cpp/llama.rn with a compact 360M model for captions, hashtags, rewrites, ideas and creator plans.
- **Messaging:** direct messages, media/voice notes, Realtime with polling fallback, typing indicators, read receipts and streak foundations.
- **Feed and creator analytics:** For You/Following feeds, save posts, interaction-based ranking, creator daily metrics and graphs.
- **Security automation:** CI currently passes Expo Doctor, TypeScript, source secret scan and production dependency audit. Latest verified run: https://github.com/creatorsam-star/Fluixx/actions/runs/47568990527 (run #309, commit 148e3d40; completed successfully on 2026-12-05).

## Explicitly not production-complete

### 1. End-to-end encrypted messaging — NOT IMPLEMENTED
Chat message bodies and uploaded chat attachments are still plaintext in Supabase. The chat screen now displays a warning that messaging is not end-to-end encrypted and advises against sending highly sensitive information. No E2EE claim or badge is permitted. A production implementation must use a maintained, reviewed protocol/library and include:
- per-device identity and signed prekeys;
- authenticated key exchange and device verification;
- persistent, encrypted session state and key rotation;
- encrypted message bodies, attachments and backups;
- safe multi-device add/remove and lost-device recovery;
- push notifications containing no plaintext;
- migration strategy for existing plaintext conversations;
- independent cryptographic review and negative security tests.

Do not write custom cryptography or simply encrypt the body with a shared app key. That would not be E2EE. A current Expo-compatible candidate, `@open-e2ee/signal-protocol-sdk`, advertises a pure-TypeScript Signal Protocol profile and MIT/Apache-2.0 licensing. Its public materials do not establish an independent security audit, and its hosted relay introduces an external processor/dependency. It is therefore a research candidate, not approved for production use. Do not add it or migrate live messages until its protocol specification, source, security review, device storage, relay/data processing terms, attachment flow and multi-device behavior have been independently assessed. No custom crypto or fallback-to-plaintext path is acceptable.

### 2. LiveKit — SERVER AND SECRETS CONFIGURED; RUNTIME NOT DEVICE-VERIFIED
The user created a LiveKit Cloud project and reported adding `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` to Supabase Edge Function secrets. The `livekit-token` Edge Function is ACTIVE (version 4) with JWT verification enabled; Supabase documents that newly set secrets are available to functions immediately, so redeployment is not required just to load secrets. This confirms configuration work, not a successful media connection. The app still needs a two-device runtime check for camera/microphone publishing, push delivery, reconnection, call end/decline, and live host/viewer/speaker permissions. The API secret must remain in Supabase only.
The API secret must remain in Supabase only. If credentials need rotation, replace the three secrets in Supabase Dashboard → Edge Functions → Secrets. Supabase makes updated secrets available to deployed functions immediately; no redeploy is needed solely for a secret change.


### 3. Advanced 3D AR — NOT IMPLEMENTED
The current lens screen is 2D overlays anchored to detected face bounds. It is not a 3D face-mesh lens engine. No compatible, maintained, zero-cost native SDK has yet passed licensing, Android 12 compatibility, Expo SDK 57 integration and security review; no speculative native dependency has been added. 3D mesh deformation, depth/occlusion, animated 3D assets, hand tracking, lens authoring/marketplace and GPU tuning remain future work. Do not represent the existing 2D overlays as Snapchat-grade AR. A real 3D implementation requires a compatible maintained native AR/face-mesh SDK, device support review, licensing review and physical-device profiling; no safe zero-cost drop-in implementation has been verified.

### 4. Full device, security and performance testing — NOT COMPLETED
CI passing is static validation, not a device test, penetration test or load test. No physical Android/iOS device run, two-account acceptance run, independent E2EE review, RLS penetration test or concurrency/load test has been certified.

## Release test matrix (must be completed before public launch)

- Android: clean development build; install/upgrade; sign-in/out; permissions; camera; editor export; duet/stitch; AI model download/inference; low-memory and thermal checks.
- iOS: clean native build; camera/microphone permissions; media export; AR orientation; calls and live.
- Two accounts/two devices: messaging, receipts, typing, blocks, private accounts, Stories audiences, close friends, follow feed, calls, live roles and notifications.
- Privacy/security: RLS negative tests for cross-user messages/media/receipts/call rooms; storage path authorization; rate limits; token expiry/revocation; secret scan; dependency audit; account deletion and backup/restore.
- Network/performance: Wi-Fi/mobile handoff, packet loss, offline/online recovery, long-feed memory, upload cancellation/retry, video export size/duration, Realtime reconnect, concurrent live viewers.
- Accessibility/moderation: screen-reader labels, contrast, report/block flows, abuse/rate-limit testing, incident-response and backup restore drills.

## Remaining Supabase setting
Leaked-password protection remains disabled because the user reported that Supabase makes this control unavailable on the current free plan. Other email security settings were configured by the user. Revisit this control only if the project plan changes; do not ask the user to pay just to clear the warning.

## Cost note
The app code and CI checks can be developed with free tooling, but real-time media needs a reachable LiveKit server and bandwidth; reliable production hosting, TURN, storage and traffic may create costs. Do not promise unlimited free video calls/live streaming.
