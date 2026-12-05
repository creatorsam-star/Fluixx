-- Reject ambiguous or traversal-like object paths in private media metadata.
alter table public.user_media
  add constraint user_media_path_shape_check
  check (
    char_length(storage_path) between 39 and 512
    and storage_path !~ '(^|/)\.\.?(/|$)'
    and storage_path !~ '//'
    and storage_path !~ '^/'
  );
