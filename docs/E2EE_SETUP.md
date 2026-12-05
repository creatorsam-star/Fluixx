# FLUIXX E2EE setup

The mobile client now uses the OpenE2EE Signal Protocol SDK with an **application-bound** Relay identity. The app does not use device-owned Sandbox identities as production identities.

## 1. Create the free Relay Sandbox

Create an OpenE2EE Relay project and its Sandbox environment. Select **Custom token from your backend (ES256)** as the Sandbox identity profile before registering any devices. Do not register a device in the default device-owned profile first; an in-use environment cannot switch identity profiles.

Keep the Sandbox connection URL and publishable key from the Relay Console.

## 2. Generate a signing key pair

Run:

```sh
node scripts/generate-e2ee-relay-key.mjs
```

The script creates `e2ee-relay-private.jwk.json` locally and prints the public JWK. The private file is ignored by Git. Never commit it, paste it into app code, or share it in chat.

In the Relay Console, configure:
- Issuer: `https://<your-supabase-project-ref>.supabase.co/functions/v1/signal-relay-identity`
- Audience: `fluixx-signal-relay-sandbox`
- Subject claim: `sub`
- Signing key: the public JWK printed by the script

Use the same issuer, audience, and key ID in Supabase secrets.

## 3. Configure Supabase Edge Function secrets

In Supabase Dashboard → Project Settings → Edge Functions → Secrets, add:

- `E2EE_RELAY_PRIVATE_JWK`: the complete JSON contents of `e2ee-relay-private.jwk.json`
- `E2EE_RELAY_KID`: `fluixx-e2ee-sandbox-2026-01`
- `E2EE_RELAY_ISSUER`: the exact issuer configured in the Relay Console
- `E2EE_RELAY_AUDIENCE`: `fluixx-signal-relay-sandbox`
- `E2EE_RELAY_PUBLISHABLE_KEY`: the Sandbox publishable key
- `E2EE_RELAY_ENVIRONMENT`: `sandbox`

The Edge Function signs short-lived (five-minute) ES256 assertions only after verifying the caller's FLUIXX Supabase session. It derives the subject from the verified user ID, never from client-supplied identity data. It only issues normal-assurance assertions; recovery and elevated assurance need a separately designed, verified flow.

## 4. Configure the mobile build

Set `EXPO_PUBLIC_OPEN_E2EE_SIGNAL_RELAY_URL` to the Sandbox connection URL in the local `.env` file and in the EAS build environment used by the Android preview/release profile.

The URL is public configuration, not a private key. Never place the private JWK or any signing secret in Expo, EAS, GitHub client variables, or the app bundle.

## 5. Device build and first registration

The app uses SQLCipher-backed Expo SQLite and SecureStore for protocol state. Build a fresh Android development/preview binary after adding the native SQLCipher config. Expo Go is not supported for E2EE.

Each participant must:
1. Sign in to FLUIXX.
2. Install a build containing the same Relay URL.
3. Open a direct chat once to register their device and bind the Relay identity to their FLUIXX account.
4. Compare the 60-digit safety number through a separate trusted channel and tap **Verify** only when every digit matches.

The first device identity is stored in encrypted local storage. Losing that device's protocol store can prevent access to its Relay identity and message history. Device linking/recovery must be completed before multi-device or reinstall recovery is promised.

## Current scope and safety boundaries

- Text messages use the Signal Protocol Relay and are encrypted before leaving the sender's device.
- The Relay sees routing/timing/size metadata, not plaintext.
- The local message history database refuses to open unless SQLCipher is present and its cipher version can be queried.
- Legacy messages already stored in Supabase remain plaintext; this change does not retroactively encrypt them.
- E2EE mode blocks plaintext fallback. If the Relay or identity setup fails, sending is blocked.
- Image/video/voice attachments are intentionally disabled in E2EE mode until the SDK's encrypted attachment object-store workflow is fully integrated.
- Device linking, read receipts, push wake integration, group E2EE, and independent security review remain outstanding.
- OpenE2EE states its SDK has not been independently audited. Do not treat this as a security certification.
