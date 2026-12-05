-- Move privileged social graph mutations out of the exposed API schema.
-- Public RPC wrappers remain SECURITY INVOKER and call the private SECURITY DEFINER implementations.
alter function public.block_user(uuid) set schema private;
alter function public.follow_user(uuid) set schema private;
alter function public.respond_to_follow_request(uuid, boolean) set schema private;
alter function public.unblock_user(uuid) set schema private;
alter function public.unfollow_user(uuid) set schema private;

grant usage on schema private to authenticated;
grant execute on function private.block_user(uuid) to authenticated;
grant execute on function private.follow_user(uuid) to authenticated;
grant execute on function private.respond_to_follow_request(uuid, boolean) to authenticated;
grant execute on function private.unblock_user(uuid) to authenticated;
grant execute on function private.unfollow_user(uuid) to authenticated;
revoke all on function private.block_user(uuid) from public, anon;
revoke all on function private.follow_user(uuid) from public, anon;
revoke all on function private.respond_to_follow_request(uuid, boolean) from public, anon;
revoke all on function private.unblock_user(uuid) from public, anon;
revoke all on function private.unfollow_user(uuid) from public, anon;

create or replace function public.block_user(target_user_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.block_user(target_user_id); $$;
create or replace function public.follow_user(target_user_id uuid)
returns text language sql security invoker set search_path = ''
as $$ select private.follow_user(target_user_id); $$;
create or replace function public.respond_to_follow_request(requester_id uuid, approve boolean)
returns text language sql security invoker set search_path = ''
as $$ select private.respond_to_follow_request(requester_id, approve); $$;
create or replace function public.unblock_user(target_user_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.unblock_user(target_user_id); $$;
create or replace function public.unfollow_user(target_user_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.unfollow_user(target_user_id); $$;

revoke all on function public.block_user(uuid) from public, anon;
revoke all on function public.follow_user(uuid) from public, anon;
revoke all on function public.respond_to_follow_request(uuid, boolean) from public, anon;
revoke all on function public.unblock_user(uuid) from public, anon;
revoke all on function public.unfollow_user(uuid) from public, anon;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.follow_user(uuid) to authenticated;
grant execute on function public.respond_to_follow_request(uuid, boolean) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.unfollow_user(uuid) to authenticated;
