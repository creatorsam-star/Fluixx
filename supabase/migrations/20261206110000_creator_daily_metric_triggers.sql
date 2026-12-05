-- Server-owned daily creator metrics. Client users cannot write aggregate values.
create or replace function public.bump_creator_metric(
  p_author_id uuid, p_day date, p_metric text, p_delta bigint
) returns void
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.creator_daily_metrics(author_id,metric_date)
  values(p_author_id,p_day)
  on conflict(author_id,metric_date) do nothing;

  if p_metric = 'post_count' then
    update public.creator_daily_metrics set post_count = greatest(0,post_count + p_delta::integer)
      where author_id=p_author_id and metric_date=p_day;
  elsif p_metric = 'impressions' then
    update public.creator_daily_metrics set impressions = greatest(0,impressions + p_delta)
      where author_id=p_author_id and metric_date=p_day;
  elsif p_metric = 'likes' then
    update public.creator_daily_metrics set likes = greatest(0,likes + p_delta)
      where author_id=p_author_id and metric_date=p_day;
  elsif p_metric = 'comments' then
    update public.creator_daily_metrics set comments = greatest(0,comments + p_delta)
      where author_id=p_author_id and metric_date=p_day;
  elsif p_metric = 'shares' then
    update public.creator_daily_metrics set shares = greatest(0,shares + p_delta)
      where author_id=p_author_id and metric_date=p_day;
  end if;
end;
$$;
revoke all on function public.bump_creator_metric(uuid,date,text,bigint) from public,anon,authenticated;

create or replace function public.metric_new_post()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  perform public.bump_creator_metric(new.author_id,timezone('utc',new.created_at)::date,'post_count',1);
  return new;
end; $$;
drop trigger if exists posts_creator_metrics_insert on public.posts;
create trigger posts_creator_metrics_insert after insert on public.posts
for each row execute function public.metric_new_post();

create or replace function public.metric_new_like()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_author uuid; v_day date;
begin
  select author_id into v_author from public.posts where id=new.post_id;
  if v_author is not null then
    v_day:=timezone('utc',new.created_at)::date;
    perform public.bump_creator_metric(v_author,v_day,'likes',1);
  end if;
  return new;
end; $$;
drop trigger if exists post_likes_creator_metrics_insert on public.post_likes;
create trigger post_likes_creator_metrics_insert after insert on public.post_likes
for each row execute function public.metric_new_like();

create or replace function public.metric_removed_like()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_author uuid;
begin
  select author_id into v_author from public.posts where id=old.post_id;
  if v_author is not null then
    perform public.bump_creator_metric(v_author,timezone('utc',old.created_at)::date,'likes',-1);
  end if;
  return old;
end; $$;
drop trigger if exists post_likes_creator_metrics_delete on public.post_likes;
create trigger post_likes_creator_metrics_delete after delete on public.post_likes
for each row execute function public.metric_removed_like();

create or replace function public.metric_new_comment()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_author uuid;
begin
  select author_id into v_author from public.posts where id=new.post_id;
  if v_author is not null then
    perform public.bump_creator_metric(v_author,timezone('utc',new.created_at)::date,'comments',1);
  end if;
  return new;
end; $$;
drop trigger if exists post_comments_creator_metrics_insert on public.post_comments;
create trigger post_comments_creator_metrics_insert after insert on public.post_comments
for each row execute function public.metric_new_comment();

create or replace function public.metric_feed_event()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_author uuid; v_metric text;
begin
  select author_id into v_author from public.posts where id=new.post_id;
  if v_author is null then return new; end if;
  v_metric:=case when new.event_type='impression' then 'impressions'
                 when new.event_type='share' then 'shares' else null end;
  if v_metric is not null then
    perform public.bump_creator_metric(v_author,timezone('utc',new.created_at)::date,v_metric,1);
  end if;
  return new;
end; $$;
drop trigger if exists feed_events_creator_metrics_insert on public.feed_events;
create trigger feed_events_creator_metrics_insert after insert on public.feed_events
for each row execute function public.metric_feed_event();
