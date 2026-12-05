# Stage 3 — Media foundation and private library

## Implemented
- A private Supabase Storage bucket named `user-media`.
- Per-file limit: 25 MiB; accepted MIME types: JPEG, PNG, WEBP, MP4 and QuickTime MOV.
- Every object is stored under the authenticated user's UUID folder.
- Storage policies allow each signed-in user to upload, read, update and delete only objects in their own folder.
- `public.user_media` stores media metadata and has row-level security for owner-only access.
- `src/lib/media.ts` provides upload, list, short-lived signed URL and delete helpers.
- Create screen now uses Expo ImagePicker for gallery selection and photo capture, uploads selected media, displays the user's private image library, and supports deletion.

## Limitations
- Camera capture currently takes photos only; video capture is not yet enabled.
- Video uploads are stored but not played in the app yet.
- This is private storage, not a public feed or Story publisher. Public delivery needs separate visibility rules, moderation and abuse controls.
- Signed URLs are temporary and must not be stored as permanent URLs.
- Free Supabase storage and bandwidth have quotas; 25 MiB is a per-file ceiling, not unlimited free storage.
- Real Android device tests for permission prompts, picker behavior, upload/download/delete and cross-account denial remain required.
