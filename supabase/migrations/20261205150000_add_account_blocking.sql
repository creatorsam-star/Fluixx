-- Account blocking and follow-interaction protections.
create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_no_self check (blocker_id <> blocked_id)
);
alter table public.user_blocks enable row level security;
drop policy if exists "Users can view their own blocks" on public.user_blocks;
create policy "Users can view their own blocks" on public.user_blocks for select to authenticated using ((select auth.uid()) = blocker_id);
revoke insert, update, delete on public.user_blocks from anon, authenticated;
grant select on public.user_blocks to authenticated;

create or replace function public.block_user(target_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare actor_id uuid := auth.uid();
begin
  if actor_id is null then raise exception 'Sign in required'; end if;
  if target_user_id is null or target_user_id = actor_id then raise exception 'You cannot block this account'; end if;
  if not exists (select 1 from public.profiles p where p.id = target_user_id) then raise exception 'Account not found'; end if;
  insert into public.user_blocks (blocker_id, blocked_id) values (actor_id, target_user_id) on conflict do nothing;
  delete from public.user_follows where (follower_id = actor_id and following_id = target_user_id) or (follower_id = target_user_id and following_id = actor_id);
end;
$$;

create or replace function public.unblock_user(target_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare actor_id uuid := auth.uid();
begin
  if actor_id is null then raise exception 'Sign in required'; end if;
  delete from public.user_blocks where blocker_id = actor_id and blocked_id = target_user_id;
end;
$$;

create or replace function public.follow_user(target_user_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare actor_id uuid := auth.uid(); target_private boolean; next_status text;
begin
  if actor_id is null then raise exception 'Sign in required'; end if;
  if target_user_id is null or target_user_id = actor_id then raise exception 'You cannot follow this account'; end if;
  if exists (select 1 from public.user_blocks b where (b.blocker_id = actor_id and b.blocked_id = target_user_id) or (b.blocker_id = target_user_id and b.blocked_id = actor_id)) then raise exception 'This follow is unavailable'; end if;
  select p.is_private into target_private from public.profiles p where p.id = target_user_id;
  if not found then raise exception 'Account not found'; end if;
  next_status := case when coalesce(target_private, false) then 'pending' else 'accepted' end;
  insert into public.user_follows (follower_id, following_id, status) values (actor_id, target_user_id, next_status)
  on conflict (follower_id, following_id) do update set status = case when public.user_follows.status = 'accepted' then 'accepted' else excluded.status end, updated_at = now();
  return next_status;
end;
$$;

create or replace function public.respond_to_follow_request(requester_id uuid, approve boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare actor_id uuid := auth.uid();
begin
  if actor_id is null then raise exception 'Sign in required'; end if;
  if requester_id is null then raise exception 'Invalid request'; end if;
  if exists (select 1 from public.user_blocks b where (b.blocker_id = actor_id and b.blocked_id = requester_id) or (b.blocker_id = requester_id and b.blocked_id = actor_id)) then raise exception 'This request is unavailable'; end if;
  if approve then
    update public.user_follows set status = 'accepted', updated_at = now() where follower_id = requester_id and following_id = actor_id and status = 'pending';
    if not found then raise exception 'Pending follow request not found'; end if;
    return 'accepted';
  else
    delete from public.user_follows where follower_id = requester_id and following_id = actor_id and status = 'pending';
    if not found then raise exception 'Pending follow request not found'; end if;
    return 'rejected';
  end if;
end;
$$;

create or replace function public.unfollow_user(target_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare actor_id uuid := auth.uid();
begin
  if actor_id is null then raise exception 'Sign in required'; end if;
  delete from public.user_follows where follower_id = actor_id and following_id = target_user_id;
end;
$$;

revoke all on function public.block_user(uuid) from public, anon;
revoke all on function public.unblock_user(uuid) from public, anon;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
