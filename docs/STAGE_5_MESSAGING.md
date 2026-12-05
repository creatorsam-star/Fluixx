# FLUIXX Stage 5 — Messaging Foundation

**Status: Text messaging source and database foundation implemented; end-to-end testing pending.**

## Implemented
- `conversations`, `conversation_members`, and `messages` tables.
- Row Level Security enabled on all three tables.
- Conversation and message indexes for participant lookup and chronological message history.
- Username search in Inbox to start a direct conversation.
- Direct conversation creation and participant membership.
- Text message send and message history UI.
- Image/video attachment selection and upload to private user media storage.
- Voice-note recording, preview/discard, send and playback.
- Per-conversation Supabase Realtime INSERT subscription with a 30-second polling fallback.
- Video attachments now render with native Expo Video playback controls.
- Block relationship checks when adding participants and sending messages, using private-schema database helpers.

## Important limitations
- This is not end-to-end encrypted. Do not describe FLUIXX messages as E2EE or claim that the service cannot access them.
- Read receipts and typing indicators are not implemented.
- Push delivery remains dependent on EAS credentials and physical-device verification; in-app notifications are separate from guaranteed push delivery.
- Message retention, user deletion/export and moderation/report workflows still need design and testing.
- The private media bucket is not used for message attachments and must not be made public.
- Direct-chat duplicate prevention is currently a client-side lookup, not a database uniqueness guarantee. Concurrent starts can create duplicate conversations.
- Polling every five seconds increases database usage; tune it before public scale and replace with authenticated Realtime or push delivery after authorization testing.

## Required verification before public launch
- Test with two separate accounts on Android.
- Confirm a non-member cannot read conversations, participants or messages.
- Confirm blocked users cannot start a chat or send messages in either direction.
- Confirm a third account cannot read any message history.
- Confirm sign-out and account switching do not expose cached chat content.
- Add rate limits, abuse reporting, deletion/export, and retention controls.
- Review private-schema helper permissions and run Supabase security advisors.


## Latest client update
- Chat now subscribes to message INSERT events for the active conversation and retains a 30-second polling fallback for reconnect/reliability.
- Chat supports text, image, video and recorded voice-note messages. Video attachments use native playback controls.
- These capabilities are code-level implementations only; validate upload/playback, Realtime authorization, reconnect, sign-out cache isolation and two-account access on Android before release.
