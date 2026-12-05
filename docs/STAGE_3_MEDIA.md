# Stage 3 — Private media foundation

## Implemented
- A private Supabase Storage bucket named `user-media`.
- Per-file limit: 25 MiB; accepted MIME types: JPEG, PNG, WEBP, MP4 and QuickTime MOV.
- Every object is stored under the authenticated user's UUID folder.
- Storage policies allow each signed-in user to upload, read, update and delete only objects in their own folder.
- `public.user_media` stores media metadata and has row-level security for owner-only access.
- `src/lib/media.ts` provides upload, list, short-lived signed URL and delete helpers. Failed metadata inserts trigger a best-effort cleanup of the uploaded object.

## Important limitations
- The app does not yet include a native media picker, camera capture, video transcoding, feed publishing, Stories, or public sharing.
- Signed URLs are temporary; do not store them as permanent media URLs.
- Media records and storage are private. Public feed delivery must be designed separately with moderation, visibility rules and abuse controls before exposing media.
- The free Supabase plan has storage and bandwidth quotas. The 25 MiB cap is a per-file ceiling, not a promise of unlimited free storage.
- Client-provided file size and MIME type are convenience checks; server-side bucket limits and RLS are the enforcement layer. Validate actual file content before public distribution.

## Verification
- Bucket verified as private with a 25 MiB limit and the expected MIME allowlist.
- RLS enabled on `public.user_media`.
- Supabase security advisor returned no findings immediately after migration.
- Real-device upload/download/delete and cross-account denial tests are still required.
