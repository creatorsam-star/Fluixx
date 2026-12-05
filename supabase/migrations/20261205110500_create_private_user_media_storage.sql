-- FLUIXX Stage 3: private user media storage.
-- The bucket is private; object paths begin with the authenticated user's UUID.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'user-media',
  'user-media',
  false,
  26214400,
  array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.user_media (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  media_type text not null check (media_type in ('image','video')),
  mime_type text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0 and file_size_bytes <= 26214400),
  caption text not null default '' check (char_length(caption) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists user_media_user_created_idx
  on public.user_media (user_id, created_at desc);

alter table public.user_media enable row level security;

drop policy if exists "Users can read their own media records" on public.user_media;
create policy "Users can read their own media records"
  on public.user_media for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can add their own media records" on public.user_media;
create policy "Users can add their own media records"
  on public.user_media for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own media records" on public.user_media;
create policy "Users can update their own media records"
  on public.user_media for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own media records" on public.user_media;
create policy "Users can delete their own media records"
  on public.user_media for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.user_media to authenticated;

drop policy if exists "Users can upload into their own folder" on storage.objects;
create policy "Users can upload into their own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can read their own media files" on storage.objects;
create policy "Users can read their own media files"
  on storage.objects for select to authenticated
  using (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can update their own media files" on storage.objects;
create policy "Users can update their own media files"
  on storage.objects for update to authenticated
  using (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can delete their own media files" on storage.objects;
create policy "Users can delete their own media files"
  on storage.objects for delete to authenticated
  using (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
