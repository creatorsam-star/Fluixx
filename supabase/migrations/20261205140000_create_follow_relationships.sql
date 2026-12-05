-- FLUIXX Stage 4: secure follow relationships and private-account requests.
create table if not exists public.user_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint user_follows_no_self check (follower_id <> following_id)
);

create index if not exists user_follows_following_status_idx
  on public.user_follows (following_id, status, created_at desc);
create index if not exists user_follows_follower_status_idx
  on public.user_follows (follower_id, status, created_at desc);

alter table public.user_follows enable row level security;
drop policy if exists "Users can view follow relationships involving them" on public.user_follows;
create policy "Users can view follow relationships involving them"
  on public.user_follows for select to authenticated
  using ((select auth.uid()) = follower_id or (select auth.uid()) = following_id);

revoke insert, update, delete on public.user_follows from anon, authenticated;
grant select on public.user_follows to authenticated;

create or replace function public.follow_user(target_user_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  target_private boolean;
  next_status text;
begin
  if actor_id is null then raise exception 'Sign in required'; end if;
  if target_user_id is null or target_user_id = actor_id then raise exception 'You cannot follow this account'; end if;

  select p.is_private into target_private
  from public.profiles p where p.id = target_user_id;
  if not found then raise exception 'Account not found'; end if;

  next_status := case when coalesce(target_private, false) then 'pending' else 'accepted' end;

  insert into public.user_follows (follower_id, following_id, status)
  values (actor_id, target_user_id, next_status)
  on conflict (follower_id, following_id) do update
    set status = case
      when public.user_follows.status = 'accepted' then 'accepted'
      else excluded.status
    end,
    updated_at = now();

  return next_status;
end;
$$;

create or replace function public.respond_to_follow_request(requester_id uuid, approve boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
begin
  if actor_id is null then raise exception 'Sign in required'; end if;
  if requester_id is null then raise exception 'Invalid request'; end if;

  if approve then
    update public.user_follows
      set status = 'accepted', updated_at = now()
      where follower_id = requester_id and following_id = actor_id and status = 'pending';
    if not found then raise exception 'Pending follow request not found'; end if;
    return 'accepted';
  else
    delete from public.user_follows
      where follower_id = requester_id and following_id = actor_id and status = 'pending';
    if not found then raise exception 'Pending follow request not found'; end if;
    return 'rejected';
  end if;
end;
$$;

create or replace function public.unfollow_user(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare actor_id uuid := auth.uid();
begin
  if actor_id is null then raise exception 'Sign in required'; end if;
  delete from public.user_follows
    where follower_id = actor_id and following_id = target_user_id;
end;
$$;

revoke all on function public.follow_user(uuid) from public, anon;
revoke all on function public.respond_to_follow_request(uuid, boolean) from public, anon;
revoke all on function public.unfollow_user(uuid) from public, anon;
grant execute on function public.follow_user(uuid) to authenticated;
grant execute on function public.respond_to_follow_request(uuid, boolean) to authenticated;
grant execute on function public.unfollow_user(uuid) to authenticated;
