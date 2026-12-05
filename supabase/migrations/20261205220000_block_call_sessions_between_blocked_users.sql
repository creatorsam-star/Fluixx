drop policy if exists "Conversation members can start calls" on public.call_sessions;
create policy "Conversation members can start calls" on public.call_sessions
for insert to authenticated
with check (
  caller_id = (select auth.uid())
  and caller_id <> callee_id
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
  and not private.is_blocked_with(callee_id)
);
