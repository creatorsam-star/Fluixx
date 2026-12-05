-- Stage 8: Premium entitlement foundation and launch promotion
-- The launch window remains closed until the project owner sets launch_at and ends_at
-- in private.premium_launch_config using the trusted Supabase SQL editor.

create schema if not exists private;

create table if not exists private.premium_launch_config (
  singleton boolean primary key default true check (singleton),
  launch_at timestamptz,
  ends_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint premium_launch_window_valid check (ends_at is null or launch_at is null or ends_at > launch_at)
);

insert into private.premium_launch_config(singleton, launch_at, ends_at)
values (true, null, null)
on conflict (singleton) do nothing;

create table if not exists private.premium_promo_claims (
  claim_number bigint generated always as identity primary key,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  award_type text not null check (award_type in ('lifetime','one_month')),
  claimed_at timestamptz not null default now()
);

create table if not exists public.premium_entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tier text not null default 'premium' check (tier = 'premium'),
  source text not null check (source in ('launch_promotion','subscription','admin_grant')),
  status text not null default 'active' check (status in ('active','expired','revoked')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  constraint premium_entitlement_dates_valid check (ends_at is null or ends_at > starts_at)
);

create index if not exists premium_entitlements_status_end_idx
on public.premium_entitlements(status, ends_at);

alter table public.premium_entitlements enable row level security;
create policy "users read own premium entitlement"
on public.premium_entitlements for select to authenticated
using ((select auth.uid()) = user_id);

revoke all on public.premium_entitlements from anon, authenticated;
grant select on public.premium_entitlements to authenticated;
revoke all on private.premium_launch_config from anon, authenticated;
revoke all on private.premium_promo_claims from anon, authenticated;

create or replace function private.claim_fluixx_launch_premium()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email_confirmed_at timestamptz;
  v_launch_at timestamptz;
  v_ends_at timestamptz;
  v_claim_count bigint;
  v_award text;
  v_existing public.premium_entitlements%rowtype;
  v_has_profile boolean;
  v_has_action boolean;
  v_previous_award text;
begin
  if v_user_id is null then
    raise exception 'Sign in to check launch Premium eligibility.';
  end if;

  select * into v_existing
  from public.premium_entitlements
  where user_id = v_user_id and status = 'active'
    and (ends_at is null or ends_at > now());

  if found then
    return jsonb_build_object('status','already_premium','source',v_existing.source,'ends_at',v_existing.ends_at);
  end if;

  select award_type into v_previous_award
  from private.premium_promo_claims where user_id = v_user_id;

  if found then
    return jsonb_build_object('status','previously_claimed','award',v_previous_award);
  end if;

  select email_confirmed_at into v_email_confirmed_at
  from auth.users where id = v_user_id;

  if v_email_confirmed_at is null then
    raise exception 'Verify your email before claiming launch Premium.';
  end if;

  select exists (
    select 1 from public.profiles
    where id = v_user_id
      and length(trim(username)) >= 3
      and length(trim(display_name)) >= 1
  ) into v_has_profile;

  if not v_has_profile then
    raise exception 'Complete your username and display name before claiming.';
  end if;

  select (
    exists(select 1 from public.posts where author_id = v_user_id)
    or exists(select 1 from public.post_comments where author_id = v_user_id)
    or exists(select 1 from public.post_likes where user_id = v_user_id)
    or exists(select 1 from public.user_follows where (follower_id = v_user_id or following_id = v_user_id) and status = 'accepted')
  ) into v_has_action;

  if not v_has_action then
    raise exception 'Complete at least one meaningful social action before claiming.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('fluixx-launch-premium-promotion'));

  select launch_at, ends_at into v_launch_at, v_ends_at
  from private.premium_launch_config where singleton = true;

  if v_launch_at is null or v_ends_at is null then
    raise exception 'The FLUIXX launch promotion has not been opened yet.';
  end if;

  if now() < v_launch_at or now() >= v_ends_at then
    raise exception 'The FLUIXX launch promotion is not currently active.';
  end if;

  select count(*) into v_claim_count from private.premium_promo_claims;

  if v_claim_count >= 15 then
    raise exception 'All launch Premium rewards have been claimed.';
  elsif v_claim_count < 5 then
    v_award := 'lifetime';
  else
    v_award := 'one_month';
  end if;

  insert into private.premium_promo_claims(user_id, award_type)
  values (v_user_id, v_award);

  insert into public.premium_entitlements(user_id, source, status, starts_at, ends_at)
  values (
    v_user_id,
    'launch_promotion',
    'active',
    now(),
    case when v_award = 'lifetime' then null else now() + interval '1 month' end
  )
  on conflict (user_id) do update
  set source = excluded.source, status = excluded.status,
      starts_at = excluded.starts_at, ends_at = excluded.ends_at;

  return jsonb_build_object('status','claimed','award',v_award,'ends_at',case when v_award='lifetime' then null else now()+interval '1 month' end);
end;
$$;

revoke all on function private.claim_fluixx_launch_premium() from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.claim_fluixx_launch_premium() to authenticated;

create or replace function public.claim_launch_premium()
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.claim_fluixx_launch_premium();
$$;

revoke all on function public.claim_launch_premium() from public, anon;
grant execute on function public.claim_launch_premium() to authenticated;
