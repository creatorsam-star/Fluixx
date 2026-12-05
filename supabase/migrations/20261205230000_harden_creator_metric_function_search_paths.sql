-- Harden SECURITY DEFINER creator-metric routines against object shadowing.
-- All application objects referenced by these functions are schema-qualified.
alter function public.bump_creator_metric(uuid, date, text, bigint) set search_path = '';
alter function public.metric_feed_event() set search_path = '';
alter function public.metric_new_comment() set search_path = '';
alter function public.metric_new_like() set search_path = '';
alter function public.metric_new_post() set search_path = '';
alter function public.metric_removed_like() set search_path = '';
