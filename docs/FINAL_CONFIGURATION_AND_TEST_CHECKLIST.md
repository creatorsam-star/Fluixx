# FLUIXX final configuration and test checklist

This file records actions that cannot honestly be completed by editing repository code alone.

## LiveKit setup (owner/operator action)
1. Create or provision a reachable LiveKit server (Cloud or self-hosted). Confirm TLS, UDP/TCP firewall rules and TURN.
2. Keep API credentials private. From a trusted local terminal, set Supabase Edge Function secrets:
   ```sh
   supabase login
   supabase link --project-ref vgvgszpcptmfziwnmlye
   supabase secrets set LIVEKIT_URL='wss://YOUR-HOST' LIVEKIT_API_KEY='YOUR-KEY' LIVEKIT_API_SECRET='YOUR-SECRET'
   ```
3. Deploy the function:
   ```sh
   supabase functions deploy livekit-token
   ```
4. Build/install the native Android development build, sign in on two devices/accounts, and test calls and live rooms. Do not use Expo Go for native modules.

## E2EE acceptance requirements
Do not ship a home-grown cipher. Before implementation, select a maintained and independently reviewed Signal-protocol or MLS implementation with a compatible React Native/Hermes native integration and license compatible with FLUIXX distribution. Then implement persistent per-device identity/prekey/session stores, verification, key rotation, device revocation, recovery, encrypted attachments, ciphertext-only push, and plaintext migration. Obtain an independent cryptographic review and test cross-device/interoperability and failure recovery before enabling an E2EE indicator.

## Advanced 3D lenses acceptance requirements
Select a maintained native SDK that explicitly supports React Native/Expo development builds and the target Android/iOS versions. Verify license, face-mesh landmarks, depth/occlusion, GPU rendering and offline/on-device processing. Implement and profile on low/mid-tier Android hardware before enabling it for all users. Current shipped code is face-tracked 2D overlays only.

## Device/security test evidence
Record device model, OS, app build/commit, test account roles, test cases, pass/fail, logs and defects. Required: two Android devices, two iOS devices (or clearly mark iOS unavailable), cross-account RLS negative tests, network interruption/recovery, media upload/export, call/live role checks, and memory/thermal profiling. Static CI success is not a substitute.

## Latest static CI
Run 47538247532 passed dependency installation, Expo Doctor, TypeScript, client secret scan and production dependency audit. It does not certify native builds or runtime behavior.
