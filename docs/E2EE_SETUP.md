# FLUIXX E2EE setup

The mobile client now uses the OpenE2EE Signal Protocol SDK with an **application-bound** Relay identity. The app does not use device-owned Sandbox identities as production identities.

## 1. Create the free Relay Sandbox

Create an OpenE2EE Relay project and its Sandbox environment. Select **Custom token from your backend (ES256)** as the Sandbox identity profile before registering any devices. Do not register a device in the default device-owned profile first; an in-use environment cannot switch identity profiles.

Keep the Sandbox connection URL and publishable key from the Relay Console.

## 2. Configure the FLUIXX signing key

FLUIXX has already generated a P-256 ES256 signing pair. The private JWK is stored in Supabase Vault and is read only by the service-role-only configuration function. It is not committed to GitHub or shipped in the app.

In the Relay Console, configure:
- Issuer: `https://<your-supabase-project-ref>.supabase.co/functions/v1/signal-relay-identity`
- Audience: `fluixx-signal-relay-sandbox`
- Subject claim: `sub`
- Signing key ID: `fluixx-e2ee-sandbox-2026-01`
- Public signing JWK:

```json
[
  {
    "kty": "EC",
    "crv": "P-256",
    "x": "sqdA_vk4lCy9mlijhEBxTu13U9sW4IBDbxH6GZxh6iU",
    "y": "4OBD3GsIxgHhzwCOVa7N_gs0ZVwXwBGV-juofxt7mcE",
    "kid": "fluixx-e2ee-sandbox-2026-01"
  }
]
```

The public key is safe to share with the Relay Console. Never request or export the private key.

## 3. Supabase signing-key custody

The private JWK and fixed issuer/audience/key ID are already stored in Supabase Vault. The public Edge Function can read the config only through a function granted to `service_role`; anon and authenticated users cannot execute that reader.

After you create the Relay Sandbox, provide its connection URL and publishable key. Those two public environment values still need to be added to the Vault config and the EAS build environment. Do not send or expose a private key.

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

- Direct one-to-one text messages use the Signal Protocol Relay and are encrypted before leaving the sender's device.
- Image, video, and voice attachments use the Relay's encrypted attachment workflow. The app uploads ciphertext and sends the decryption pointer inside an E2EE message. The decrypted file is cached in the app's private cache while needed and the app attempts to delete cached decrypted files on sign-out.
- The Relay sees routing, timing, and size metadata, not plaintext. Typing/presence broadcasts still use Supabase Realtime and expose activity metadata; they are not end-to-end encrypted.
- The local message history and protocol state use SQLCipher-backed device storage. The app refuses to open its local history if SQLCipher is unavailable.
- Legacy messages already stored in Supabase are hidden from clients once any conversation participant enrolls in E2EE. They remain plaintext at rest until both participants separately use the explicit **Delete old unencrypted history** action within the same 10-minute window. The first confirmation only records consent; no data is deleted until the second participant confirms. The completed action deletes the legacy message rows, receipts, and unshared attachment files; files still referenced by posts or Stories are preserved. This is deletion, not retroactive encryption.
- E2EE mode blocks plaintext fallback in the client and database. The database rejects new plaintext messages and updates in any conversation containing an E2EE-enrolled member.
- Direct one-to-one chats support E2EE. Group chat sending is blocked when E2EE is configured; group E2EE has not been implemented.
- Encrypted read receipts, device linking/revocation, generic background push wakes, chat-membership validation for decrypted Relay envelopes, and two-party consent for legacy-history deletion are implemented. Account recovery after losing all linked devices, full group E2EE, and independent security review remain outstanding.
- The OpenE2EE SDK states that it has not been independently audited. Do not treat this as a security certification.

## Sandbox limits

The Relay Sandbox is for development only. Its published limits include 10,000 delivery units per usage period, 2,500 attachment uploads, and 100 MB of live encrypted storage; default ciphertext retention is 24 hours. Use it for two-device testing, not as the production service. See the Relay Console for the current limits and usage terms.
