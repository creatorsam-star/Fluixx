-- Remove checks already enforced by the original user_media schema.
alter table public.user_media
  drop constraint if exists user_media_size_limit_check,
  drop constraint if exists user_media_caption_length_check;
