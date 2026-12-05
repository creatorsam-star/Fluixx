update storage.buckets
set allowed_mime_types = (
  select array_agg(distinct mime)
  from unnest(coalesce(allowed_mime_types, array[]::text[]) || array['audio/mp4','audio/webm','audio/aac']) as mime
)
where id='user-media';
