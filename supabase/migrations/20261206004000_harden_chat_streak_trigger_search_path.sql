create or replace function public.update_chat_streak_after_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_one uuid;
  v_two uuid;
  v_member_count integer;
  v_today date := pg_catalog.timezone('utc', pg_catalog.now())::date;
begin
  if new.sender_id is null then return new; end if;
  if not exists (
    select 1 from public.conversations c
    where c.id = new.conversation_id and c.kind = 'direct'
  ) then
    return new;
  end if;

  select pg_catalog.min(user_id), pg_catalog.max(user_id), pg_catalog.count(*)
    into v_one, v_two, v_member_count
  from public.conversation_members
  where conversation_id = new.conversation_id;

  if v_member_count <> 2 or v_one is null or v_two is null or v_one = v_two then
    return new;
  end if;
  if new.sender_id not in (v_one, v_two) then return new; end if;

  insert into public.chat_streaks (
    conversation_id, participant_one, participant_two, streak_count,
    activity_date, day_senders, updated_at
  ) values (
    new.conversation_id, v_one, v_two, 0, v_today, array[new.sender_id], pg_catalog.now()
  )
  on conflict (conversation_id) do update set
    day_senders = case
      when public.chat_streaks.activity_date = v_today
        then case when new.sender_id = any(public.chat_streaks.day_senders)
          then public.chat_streaks.day_senders
          else pg_catalog.array_append(public.chat_streaks.day_senders, new.sender_id) end
      else array[new.sender_id]
    end,
    activity_date = v_today,
    streak_count = case
      when public.chat_streaks.completed_date = v_today then public.chat_streaks.streak_count
      when (
        case
          when public.chat_streaks.activity_date = v_today
            then (select pg_catalog.count(distinct x) from pg_catalog.unnest(public.chat_streaks.day_senders || new.sender_id) x)
          else 1
        end
      ) >= 2
      then case when public.chat_streaks.completed_date = v_today - 1
        then public.chat_streaks.streak_count + 1 else 1 end
      else public.chat_streaks.streak_count
    end,
    completed_date = case
      when public.chat_streaks.completed_date = v_today then public.chat_streaks.completed_date
      when (
        case
          when public.chat_streaks.activity_date = v_today
            then (select pg_catalog.count(distinct x) from pg_catalog.unnest(public.chat_streaks.day_senders || new.sender_id) x)
          else 1
        end
      ) >= 2 then v_today
      else public.chat_streaks.completed_date
    end,
    updated_at = pg_catalog.now();

  return new;
end;
$function$;
revoke all on function public.update_chat_streak_after_message() from public, anon, authenticated;