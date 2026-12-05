# FLUIXX Stage 2 — Identity and Profiles

**Status: Supabase project connected; email/password auth and profile onboarding implemented. Live end-to-end email verification and Android device testing are still pending.**

## Dedicated backend
- Project: FLUIXX
- Project ref: `vgvgszpcptmfziwnmlye`
- Region: `eu-west-1`
- Project URL: `https://vgvgszpcptmfziwnmlye.supabase.co`
- The project is separate from OmniBiz. No OmniBiz database, tables, or settings were changed.
- Profile migration `create_fluixx_profiles` was applied and verified.
- Security advisor returned no findings at the time of the check.

## Implemented in the app
- Supabase client configured with the FLUIXX project URL and publishable key.
- AsyncStorage-backed session persistence and automatic token refresh.
- Email/password sign-up and sign-in.
- Email verification notice when sign-up does not return an active session.
- Password reset request by email.
- Profile loading, first-time profile creation, profile editing, and sign-out.
- Username validation (3–20 lowercase letters, numbers, or underscores), display name (1–40 characters), and bio (up to 160 characters).
- Profile upsert is protected by row-level security ownership checks.

## Public-key safety
The mobile app contains only the Supabase publishable key, which is intended for client applications. No service-role key or secret key is present in the app or repository. RLS is mandatory because publishable keys are public.

## Database and privacy limits
- The profiles table currently has a public-read policy. Do not store sensitive personal information in profile fields.
- Private-account mode, follow approvals, and restricted profile visibility are not enabled yet and are not offered as a working feature in this screen.
- Password reset emails can be requested, but the full mobile deep-link flow for setting a new password still needs implementation.
- Email verification behavior and delivery must be tested with a real email address before public launch.

## Remaining Stage 2 work
- Implement native deep-link handling for email confirmation and password recovery.
- Test registration, verification, login, session restoration, sign-out, reset flow, duplicate usernames, invalid inputs, and cross-user access denial.
- Run CI and Android device checks.
- Add private-account/follow-approval policies only when their complete privacy model is implemented.


## Email deep-link completion added
- Sign-up email confirmation and password reset now use the `fluixx://auth-callback` app route.
- The callback exchanges the received access and refresh tokens for a Supabase session.
- Password recovery displays a new-password form and calls `auth.updateUser`.
- Before testing, add `fluixx://auth-callback` to Supabase Authentication → URL Configuration → Redirect URLs. This dashboard allowlist step is still manual because the connected Supabase actions do not expose Auth URL configuration.
- Real email delivery, callback behavior on a built Android app, expired-link handling and recovery tests remain outstanding.
