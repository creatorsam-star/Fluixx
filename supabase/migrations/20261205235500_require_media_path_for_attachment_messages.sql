-- Prevent attachment-type messages from being created without a stored attachment.
alter table public.messages
  add constraint messages_non_text_requires_media_path
  check (message_type = 'text' or media_path is not null);
