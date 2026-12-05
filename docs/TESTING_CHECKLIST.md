# FLUIXX pre-release test checklist

This checklist is for development testing only. Do not invite the public until all security and privacy tests pass.

## One-time Supabase dashboard setup
1. Open the FLUIXX Supabase project.
2. Go to Authentication → URL Configuration.
3. Add `fluixx://auth-callback` to the Redirect URLs allowlist.
4. Save the settings.
5. Confirm the email templates still use Supabase's confirmation/reset URL placeholders so the configured redirect is honored.

## Android app setup
- Use an Expo Go build compatible with Expo SDK 57, or create a development build for this SDK.
- Rebuild the native app after adding/changing native plugins such as Expo ImagePicker.
- Sign in using a test email address that you control.
- Test with a second test account to validate cross-account rules.

## Authentication
- Sign up with a valid email.
- Open the confirmation email on the same Android device and confirm it returns to FLUIXX.
- Sign in and sign out.
- Request password reset, open the email link, and set a new password.
- Test expired/used links and incorrect passwords.
- Confirm an unverified account follows the intended email-confirmation behavior.

## Profile and social graph
- Create and edit a profile.
- Test username length, invalid characters and duplicate usernames.
- Toggle Private account on and save.
- From a second account, search the private profile and request to follow.
- Confirm the private account sees the request in Inbox and can accept or decline.
- Confirm public accounts can be followed immediately.
- Confirm follower/following counts update after follow and unfollow.
- Block a test account and verify follow relationships are removed and new follows are rejected.
- Confirm a blocked account no longer appears in the blocker's Discover search.

## Media library
- Select an image from gallery and upload it.
- Take a photo and upload it.
- Select an MP4/MOV video under 25 MiB and upload it.
- Confirm files over 25 MiB and unsupported types are rejected.
- View the private image preview and delete the file.
- Sign in as a second account and verify it cannot list or download the first account's media.
- Test on mobile data and weak Wi-Fi; note memory use and upload time.

## Required before public launch
- Test all RLS and Storage policies using two unrelated authenticated accounts.
- Confirm no private content is available through public URLs.
- Add moderation/reporting, blocking management, data deletion/export and abuse rate limits.
- Complete app-link tests on a built Android app, not only Expo Go.
- Review dependency audit output and resolve high/critical production vulnerabilities.
- Publish privacy policy, terms, community guidelines and support contact.
- Review actual Supabase storage/bandwidth usage before increasing test users.

## Known limitations
- Direct/group messages, public feed publishing, Stories, video playback, voice/video calls, AI tools and paid subscriptions are not implemented yet.
- The private-account toggle and follow approval work at the social-graph level, but private-content authorization for future posts must be enforced separately before those posts ship.
