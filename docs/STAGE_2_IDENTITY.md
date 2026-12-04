# FLUIXX Stage 2 — Identity and Profiles

**Status: Initial client-side auth/profile foundation and database migration drafted. Backend project connection and live auth verification are pending.**

## Added
- Pinned Supabase JS client and React Native AsyncStorage dependencies.
- Profile tab entry point to the sign-in/sign-up screen.
- Email/password sign-up and sign-in screen.
- Password minimum length check (8 characters).
- Email verification messaging when Supabase does not immediately create a session.
- No-secret Supabase client configuration using Expo public URL and publishable key variables.
- Profile data helper with username/display-name/bio validation.
- SQL migration for user-owned profiles with RLS, unique case-insensitive usernames, and ownership checks.
- A preview route remains available while the backend is unconfigured.

## Backend safety
A connected Supabase account currently contains a project named OmniBiz. FLUIXX must not reuse or modify that unrelated project. Create a separate FLUIXX project only after confirming the correct organization and reviewing the quoted cost. The migration in this repository is not applied to any live database.

## Required environment variables
Copy `.env.example` to `.env` and set:
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Only a publishable key belongs in the mobile app. Never add a service-role or secret key to Expo environment variables or GitHub.

## Remaining Stage 2 work
- Connect a dedicated FLUIXX Supabase project.
- Apply and verify the profile migration and RLS policies.
- Finish profile onboarding and profile editing UI.
- Add password reset and sign-out/session restoration flows.
- Test duplicate usernames, invalid inputs, unverified email, expired sessions, and cross-user access denial.
- Run CI and Android device checks.

## Username rules
3–20 lowercase letters, numbers, or underscores. Display name: 1–40 characters. Bio: up to 160 characters. Username uniqueness is case-insensitive.

## Security note
Public profile visibility is currently the baseline policy in the migration. Private-account follow approval and restricted profile fields must be implemented before private-account functionality is advertised. RLS must be expanded when social graph and privacy tables are added.
