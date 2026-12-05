create index if not exists call_sessions_conversation_idx on public.call_sessions(conversation_id);
drop policy if exists "Users can join live rooms as viewers" on public.live_room_members;
drop policy if exists "Hosts can invite speakers" on public.live_room_members;
create policy "Users and hosts can add room members" on public.live_room_members for insert to authenticated
with check (
  (user_id = (select auth.uid()) and role = 'viewer'
   and exists (select 1 from public.live_rooms lr where lr.id = live_room_members.room_id and lr.status = 'live'))
  or
  (role = 'speaker'
   and exists (select 1 from public.live_rooms lr where lr.id = live_room_members.room_id and lr.host_id = (select auth.uid()) and lr.status = 'live'))
);
drop policy if exists "Users can leave rooms and hosts can manage members" on public.live_room_members;
create policy "Users can leave rooms and hosts can manage members" on public.live_room_members for update to authenticated
using (
  user_id = (select auth.uid())
  or exists (select 1 from public.live_rooms lr where lr.id = live_room_members.room_id and lr.host_id = (select auth.uid()))
)
with check (
  (user_id = (select auth.uid()) and role = 'viewer')
  or exists (select 1 from public.live_rooms lr where lr.id = live_room_members.room_id and lr.host_id = (select auth.uid()))
);
