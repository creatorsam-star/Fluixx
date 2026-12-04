# FLUIXX Stage 1 — App Foundation

**Status: Source scaffold and automated checks pass in GitHub Actions; Android device verification remains pending.**

## Implemented in the repository
- Expo + React Native + TypeScript project manifest using the Expo SDK 57 dependency family.
- Expo Router file-based navigation.
- Five initial tabs: Home, Discover, Create, Inbox, and Profile.
- Initial FLUIXX dark visual theme and branded placeholder screens.
- Android-first app configuration and app identifiers.
- Strict TypeScript configuration and environment-variable example.
- Git ignore rules for dependencies, build output, and secrets.
- GitHub Actions workflow at `.github/workflows/validate.yml` to install dependencies, check Expo package compatibility, run Expo Doctor, and run TypeScript checks on pushes and pull requests.
- No backend, user data, payment provider, AI API, or paid infrastructure connected.

## Important status boundary
The repository now contains automated checks, but this GitHub connection cannot run Node/npm or launch an Android emulator/device. The workflow must complete successfully in GitHub Actions, and the app must still be opened and manually checked on Android before Stage 1 can be marked fully verified.

## Run locally
1. Install Node.js LTS on a computer.
2. Clone this repository and enter the project folder.
3. Run `npm install`.
4. Run `npx expo install --check`.
5. Run `npx expo-doctor`.
6. Run `npm run typecheck`.
7. Run `npx expo start`.
8. Install the Expo Go version compatible with this project's SDK on an Android phone and open the project QR code. Expo documents SDK-specific Expo Go downloads at https://expo.dev/go.

A computer or cloud development environment is needed for the Node/npm development commands. An Android phone alone, using the normal ChatGPT app, cannot run this toolchain.

## Stage 1 completion gate
- [x] Project manifest and TypeScript setup added.
- [x] Expo Router entry and root tab navigation added.
- [x] Five initial route screens added.
- [x] App configuration and secret-safe environment example added.
- [x] GitHub Actions validation workflow added.
- [x] GitHub Actions dependency installation, Expo Doctor (21/21), and TypeScript checks pass.
- [ ] App launches in Expo Go or a development build on Android.
- [ ] Basic tab navigation manually verified on Android.

Stage 1 is implementation-scaffold complete, not yet fully runtime-verified. Do not begin backend integration until automated checks are green and the Android screen flow has been checked.
