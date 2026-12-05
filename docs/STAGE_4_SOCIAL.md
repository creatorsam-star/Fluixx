# Stage 4 — Social graph foundation

## Implemented
- `public.user_follows` stores follower/following relationships and pending private-account requests.
- Row-level security limits relationship visibility to the two accounts involved.
- Database functions derive the acting user from the authenticated session; callers cannot nominate another follower identity.
- Public accounts are followed immediately; private accounts create pending requests.
- Only the account receiving a pending request can accept or decline it.
- Users can unfollow through a separate authenticated database function.
- Account blocking is available from Discover; blocking removes follow relationships in both directions and prevents new follow actions while either side has a block. Users can review and unblock accounts from their Profile screen.
- Users can submit private reports against accounts for spam, harassment, impersonation, inappropriate content or other concerns. Reports are visible only to the submitting user until moderation tooling is added.
- Discover screen supports username search and follow actions.
- Inbox displays pending follow requests and supports accept/decline.

## Security note
The write RPCs are SECURITY DEFINER because direct table writes are revoked and RLS only permits relationship reads. Each function uses a fixed empty search_path, schema-qualified tables, and derives the caller with auth.uid(). The Supabase linter flags authenticated access to SECURITY DEFINER RPCs as a warning; these functions are intentionally exposed to authenticated users for the specific operations above. Continue reviewing these functions whenever changing their SQL.

## Remaining
- Profile privacy toggle is enabled; follow approval is enforced for new follow relationships. End-to-end private content authorization remains outstanding.
- Mute controls and a moderator/admin queue for reviewing submitted reports.
- Follower/following counts and list screens are available; users can unfollow from the Following list.
- Real multi-account tests for follow, private request, accept, decline, unfollow and cross-account denial.
- Direct/group messaging is not implemented yet.
