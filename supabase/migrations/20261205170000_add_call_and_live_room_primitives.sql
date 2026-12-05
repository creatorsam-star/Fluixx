create table if not exists public.call_sessions (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  caller_id uuid not null references auth.users(id) on delete cascade,
  callee_id uuid not null references auth.users(id) on delete cascade,
  call_type text not null check (call_type in ('audio','video')),
  status text not null default 'ringing' check (status in ('ringing','accepted','declined','ended','missed','cancelled')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  ended_at timestamptz,
  constraint call_distinct_participants check (caller_id <> callee_id)
);
create index if not exists call_sessions_caller_created_idx on public.call_sessions(caller_id, created_at desc);
create index if not exists call_sessions_callee_status_idx on public.call_sessions(callee_id, status, created_at desc);
alter table public.call_sessions enable row level security;
drop policy if exists "Call participants can read sessions" on public.call_sessions;
create policy "Call participants can read sessions" on public.call_sessions for select to authenticated
using ((select auth.uid()) in (caller_id, callee_id));
drop policy if exists "Conversation members can start calls" on public.call_sessions;
create policy "Conversation members can start calls" on public.call_sessions for insert to authenticated
with check (
  caller_id = (select auth.uid())
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = call_sessions.conversation_id
      and cm.user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = call_sessions.conversation_id
      and cm.user_id = call_sessions.callee_id
  )
);
drop policy if exists "Call participants can update sessions" on public.call_sessions;
create policy "Call participants can update sessions" on public.call_sessions for update to authenticated
using ((select auth.uid()) in (caller_id, callee_id))
with check ((select auth.uid()) in (caller_id, callee_id));

create table if not exists public.live_rooms (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  status text not null default 'scheduled' check (status in ('scheduled','live','ended')),
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists live_rooms_status_created_idx on public.live_rooms(status, created_at desc);
create index if not exists live_rooms_host_created_idx on public.live_rooms(host_id, created_at desc);
alter table public.live_rooms enable row level security;
drop policy if exists "Live rooms are visible while live or to their host" on public.live_rooms;
create policy "Live rooms are visible while live or to their host" on public.live_rooms for select to authenticated
using (status = 'live' or host_id = (select auth.uid()));
drop policy if exists "Users can create their own live rooms" on public.live_rooms;
create policy "Users can create their own live rooms" on public.live_rooms for insert to authenticated
with check (host_id = (select auth.uid()) and status = 'scheduled');
drop policy if exists "Hosts can update their own live rooms" on public.live_rooms;
create policy "Hosts can update their own live rooms" on public.live_rooms for update to authenticated
using (host_id = (select auth.uid()))
with check (host_id = (select auth.uid()));

create table if not exists public.live_room_members (
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'viewer' check (role in ('viewer','speaker')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (room_id, user_id)
);
create index if not exists live_room_members_user_idx on public.live_room_members(user_id, joined_at desc);
alter table public.live_room_members enable row level security;
drop policy if exists "Room members and hosts can view room membership" on public.live_room_members;
create policy "Room members and hosts can view room membership" on public.live_room_members for select to authenticated
using (
  user_id = (select auth.uid())
  or exists (select 1 from public.live_rooms lr where lr.id = live_room_members.room_id and lr.host_id = (select auth.uid()))
);
drop policy if exists "Users can join live rooms as viewers" on public.live_room_members;
create policy "Users can join live rooms as viewers" on public.live_room_members for insert to authenticated
with check (
  user_id = (select auth.uid())
  and role = 'viewer'
  and exists (select 1 from public.live_rooms lr where lr.id = live_room_members.room_id and lr.status = 'live')
);
drop policy if exists "Hosts can invite speakers" on public.live_room_members;
create policy "Hosts can invite speakers" on public.live_room_members for insert to authenticated
with check (
  role = 'speaker'
  and exists (select 1 from public.live_rooms lr where lr.id = live_room_members.room_id and lr.host_id = (select auth.uid()) and lr.status = 'live')
);
drop policy if exists "Users can leave rooms and hosts can manage members" on public.live_room_members;
create policy "Users can leave rooms and hosts can manage members" on public.live_room_members for update to authenticated
using (
  user_id = (select auth.uid())
  or exists (select 1 from public.live_rooms lr where lr.id = live_room_members.room_id and lr.host_id = (select auth.uid()))
)
with check (
  user_id = (select auth.uid())
  or exists (select 1 from public.live_rooms lr where lr.id = live_room_members.room_id and lr.host_id = (select auth.uid()))
);
