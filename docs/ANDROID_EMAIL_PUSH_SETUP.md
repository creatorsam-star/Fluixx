# FLUIXX Android, Supabase email and Expo push setup

This guide prepares the project for owner-operated device tests. It does not claim a physical test has happened.

## A. Supabase email redirect

This must be entered in the Supabase dashboard by a project owner:

1. Open the dedicated FLUIXX project (not OmniBiz): https://supabase.com/dashboard/project/vgvgszpcptmfziwnmlye
2. Open Authentication → URL Configuration.
3. Under Redirect URLs, add exactly:
   `fluixx://auth-callback`
4. Save.
5. Keep the Site URL set to the appropriate public FLUIXX website when one exists. Do not use a random URL as the Site URL.
6. Test sign-up confirmation and password-reset links on the installed FLUIXX Android build. Check that the app opens and the callback completes.

Do not paste service-role keys, passwords or email-provider secrets into GitHub or this chat.

## B. Create and install an Android development APK

Requirements: a computer with Node.js/npm, Android phone, USB cable or ability to transfer an APK, and an Expo account. A phone alone cannot run the native build process reliably.

1. Install Node.js LTS and Git on the computer.
2. Clone the repository:
   `git clone https://github.com/creatorsam-star/Fluixx.git`
3. Enter the project and install:
   `cd Fluixx`
   `npm install`
4. Install EAS CLI:
   `npm install --global eas-cli`
5. Sign in to the owner's Expo account:
   `eas login`
6. Initialize the EAS project:
   `eas init`
   This creates an Expo project and adds its projectId to app.json. Keep the generated projectId; do not invent one.
7. Build the development APK:
   `eas build --platform android --profile development`
8. When the build finishes, open the build URL on the Android phone and install the APK. Allow installation from that source if Android asks.
9. Start the development server from the computer:
   `npx expo start --dev-client`
10. Connect the phone and computer to the same trusted Wi-Fi network, then open FLUIXX.

EAS free build availability/quotas can change. Do not add a paid plan or purchase credits without deciding first. If the free build quota is exhausted, pause rather than paying.

## C. Configure Android push credentials

1. In the Expo dashboard, open the FLUIXX EAS project created above.
2. Follow the current Expo Push Notifications setup for Android FCM v1 credentials.
3. Create an Android app in Firebase using package name `com.fluixx.social`.
4. Create a Firebase service account key for FCM v1 and upload it only through the EAS project credentials interface.
5. Never commit the JSON key to GitHub, never put it in app.json, and never send it in chat.
6. Rebuild and reinstall the development APK after credentials are configured.
7. Grant notification permission when FLUIXX requests it.
8. Sign in with a test account and allow token registration.
9. Send a message from a second test account while the recipient app is backgrounded.
10. Tap the notification and verify it opens the right conversation. Test denied permission and expired/invalid tokens too.

The app already has opt-in Expo push-token registration and a server-side push sender. Actual delivery is not verified until this test succeeds on a real Android phone.

## D. Physical-device acceptance

Use two test accounts. Best is two Android phones; one phone plus a supported Android emulator can test some flows. Test:
- email confirmation and password reset deep links;
- sign-in/out and profile editing;
- public/private follows, follow requests, block/unblock;
- image/video upload and feed/story playback;
- direct/group chat, attachments and voice notes;
- in-app and push notifications;
- report submission and moderator access;
- export and deletion using a disposable test account only.

Record each test as PASS/FAIL with Android model, OS version, app build ID and date. Do not test account deletion on your personal account.

## E. Opening the Premium launch promotion

The promotion is intentionally CLOSED in the database. Do not open it until the public launch is actually approved and announced.

On the official launch date, the owner must set the exact UTC start and end timestamps for the first calendar month after launch using the instructions in `PREMIUM_LAUNCH_SETUP.md`. The database claim operation enforces the first five lifetime awards and next ten one-month awards. The mobile app does not have permission to open or change the promotion.

Do not set the launch dates early. No payment gateway is active, and the planned US$2/month subscription is not being charged.
