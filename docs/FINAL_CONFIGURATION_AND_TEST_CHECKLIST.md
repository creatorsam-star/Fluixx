# FLUIXX final configuration and release checklist

This document separates completed configuration from work that cannot be certified by repository edits alone.

## Completed owner configuration

- Expo account/project and GitHub Actions `EXPO_TOKEN` configuration were completed by the owner.
- LiveKit Cloud project was created. The owner reported setting `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` in Supabase Edge Function secrets.
- The `livekit-token` Edge Function is deployed and ACTIVE with JWT verification enabled. The API secret must remain in Supabase only.
- Supabase email security settings were configured by the owner. Leaked-password protection remains unavailable on the current free plan; do not treat that as enabled.

## Automated checks and Android build evidence

- FLUIXX validation run #309 completed successfully: https://github.com/creatorsam-star/Fluixx/actions/runs/47568990527
- The latest recorded Android APK workflow run #4 completed successfully: https://github.com/creatorsam-star/Fluixx/actions/runs/47564549347
- Static CI checks include Expo Doctor, TypeScript, client secret scanning and production dependency audit.
- A successful cloud build is not proof that the app has been installed or that native features work on a physical device.

## Still required before public launch

### Android and iOS
- Clean install and upgrade; sign-in/out; camera and microphone permissions.
- Editor export, duet/stitch composition, AI model download/inference, low-memory and thermal checks.
- iOS native build and equivalent media/camera/call checks. Mark iOS unavailable if no test device/build exists.

### Two accounts / two devices
- Messaging, receipts, typing, blocks, private accounts, Stories audiences, Close Friends, Following feed.
- Calls, incoming push, call accept/decline/end, reconnect, live host/viewer/speaker permissions and notifications.

### Security and privacy
- Cross-account RLS negative tests for messages, media, receipts and call rooms.
- Storage path authorization, rate limits, token expiry/revocation, account deletion and backup/restore.
- Independent E2EE protocol/security review before enabling encrypted messaging.
- Current chat messages and attachments are plaintext in Supabase; the app displays a warning. Do not claim E2EE.

### Network, performance and moderation
- Wi-Fi/mobile handoff, packet loss, offline recovery, upload retry/cancellation, long-feed memory and concurrent live viewers.
- Accessibility, report/block flows, abuse/rate-limit testing, incident response and backup restore drills.

## Feature limitations that must remain visible

- Current face effects are face-tracked 2D overlays, not full 3D mesh/occlusion lenses.
- Duet/stitch and the native editor are implemented in code but require physical-device verification.
- Calls/live have client and server foundations configured but require two-device runtime verification.
- No real-device, penetration, load or independent cryptographic audit is certified by passing CI.

## Cost and data note

Development checks can use free tooling, but media hosting, storage, bandwidth, TURN and real-time video traffic may incur costs. Do not promise unlimited free calls or streaming. Avoid unnecessary large downloads and device tests until the owner has sufficient data.
