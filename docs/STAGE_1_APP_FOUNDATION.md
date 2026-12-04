# FLUIXX Stage 1 — App Foundation

**Status: Starter scaffold committed; local installation and Android runtime verification still required.**

## Implemented in the repository
- Expo + React Native + TypeScript project manifest using Expo SDK 57 dependency family.
- Expo Router file-based navigation.
- Five initial tabs: Home, Discover, Create, Inbox, and Profile.
- Initial FLUIXX dark visual theme and branded placeholder screens.
- Android-first app configuration and app identifiers.
- Strict TypeScript configuration and environment-variable example.
- Git ignore rules for dependencies, build output, and secrets.
- No backend, user data, payment provider, AI API, or paid infrastructure connected.

## Important status boundary
The source scaffold is in GitHub, but dependency installation, TypeScript checks, and running the app on a physical Android device have not been performed from this repository connection. Do not treat the app as runtime-tested yet.

## Run locally
1. Install Node.js LTS on a computer.
2. Clone this repository and enter the project folder.
3. Run `npm install`.
4. Run `npx expo start`.
5. Install Expo Go on an Android phone and scan the terminal QR code while both devices are on the same network.

Expo's official getting-started guide: https://docs.expo.dev/get-started/create-a-project/

## Stage 1 completion gate
- [x] Project manifest and TypeScript setup added.
- [x] Expo Router entry and root tab navigation added.
- [x] Five initial route screens added.
- [x] App configuration and secret-safe environment example added.
- [ ] Dependencies installed successfully on a developer machine.
- [ ] TypeScript check passes.
- [ ] App launches in Expo Go or a development build on Android.
- [ ] Basic tab navigation manually verified on Android.

Stage 1 is source-scaffold complete. The final runtime checks require a local developer environment and should be completed before Stage 2 backend or account work begins.
