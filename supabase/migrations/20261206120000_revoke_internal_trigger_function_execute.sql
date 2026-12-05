-- Trigger functions are database-internal and must not be callable through PostgREST RPC.
revoke all on function public.metric_new_post() from public, anon, authenticated;
revoke all on function public.metric_new_like() from public, anon, authenticated;
revoke all on function public.metric_removed_like() from public, anon, authenticated;
revoke all on function public.metric_new_comment() from public, anon, authenticated;
revoke all on function public.metric_feed_event() from public, anon, authenticated;
revoke all on function public.update_chat_streak_after_message() from public, anon, authenticated;
revoke all on function public.bump_creator_metric(uuid,date,text,bigint) from public, anon, authenticated;