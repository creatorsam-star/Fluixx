-- Prevent user_media metadata from being repointed to another user's storage object.
alter table public.user_media
  add constraint user_media_path_owner_check
    check (storage_path like user_id::text || '/%' and storage_path !~ '^/'),
  add constraint user_media_size_limit_check
    check (file_size_bytes > 0 and file_size_bytes <= 26214400),
  add constraint user_media_mime_type_check
    check (mime_type in ('image/jpeg','image/png','image/webp','video/mp4','video/quicktime')),
  add constraint user_media_type_matches_mime_check
    check (
      (media_type = 'image' and mime_type like 'image/%')
      or (media_type = 'video' and mime_type like 'video/%')
    ),
  add constraint user_media_caption_length_check
    check (char_length(caption) <= 500);

create or replace function private.guard_user_media_update()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.storage_path is distinct from old.storage_path
     or new.media_type is distinct from old.media_type
     or new.mime_type is distinct from old.mime_type
     or new.file_size_bytes is distinct from old.file_size_bytes
     or new.created_at is distinct from old.created_at then
    raise exception 'Media identity and storage metadata are immutable';
  end if;

  if new.storage_path not like new.user_id::text || '/%' then
    raise exception 'Media must remain inside its owner storage folder';
  end if;

  return new;
end;
$function$;

revoke all on function private.guard_user_media_update() from public, anon, authenticated;

drop trigger if exists guard_user_media_update on public.user_media;
create trigger guard_user_media_update
before update on public.user_media
for each row execute function private.guard_user_media_update();
