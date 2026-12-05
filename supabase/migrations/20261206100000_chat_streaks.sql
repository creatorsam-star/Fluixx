-- Daily direct-message streaks. A day counts only after both members send a message.
create table if not exists public.chat_streaks (
  conversation_id uuid primary key references public.conversations(id) on delete cascade,
  participant_one uuid not null references auth.users(id) on delete cascade,
  participant_two uuid not null references auth.users(id) on delete cascade,
  streak_count integer not null default 0 check (streak_count >= 0),
  activity_date date not null default (timezone('utc', now())::date),
  day_senders uuid[] not null default '{}',
  completed_date date,
  updated_at timestamptz not null default now(),
  check (participant_one < participant_two)
);
alter table public.chat_streaks enable row level security;
drop policy if exists "chat members read their streaks" on public.chat_streaks;
create policy "chat members read their streaks" on public.chat_streaks
for select to authenticated using (
  exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = chat_streaks.conversation_id
      and cm.user_id = (select auth.uid())
  )
);
grant select on public.chat_streaks to authenticated;
revoke insert, update, delete on public.chat_streaks from anon, authenticated;

create or replace function public.update_chat_streak_after_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_one uuid;
  v_two uuid;
  v_today date := timezone('utc', now())::date;
  v_senders uuid[];
begin
  if new.sender_id is null then return new; end if;
  if not exists (select 1 from public.conversations c where c.id = new.conversation_id and c.kind = 'direct') then
    return new;
  end if;

  select min(user_id), max(user_id)
    into v_one, v_two
  from public.conversation_members
  where conversation_id = new.conversation_id;

  if v_one is null or v_two is null or v_one = v_two then return new; end if;
  if new.sender_id not in (v_one, v_two) then return new; end if;

  insert into public.chat_streaks (
    conversation_id, participant_one, participant_two, streak_count,
    activity_date, day_senders, updated_at
  ) values (
    new.conversation_id, v_one, v_two, 0, v_today, array[new.sender_id], now()
  )
  on conflict (conversation_id) do update set
    day_senders = case
      when public.chat_streaks.activity_date = v_today
        then case when new.sender_id = any(public.chat_streaks.day_senders)
          then public.chat_streaks.day_senders
          else array_append(public.chat_streaks.day_senders, new.sender_id) end
      else array[new.sender_id]
    end,
    activity_date = v_today,
    streak_count = case
      when public.chat_streaks.completed_date = v_today then public.chat_streaks.streak_count
      when (
        case
          when public.chat_streaks.activity_date = v_today
            then (select count(distinct x) from unnest(public.chat_streaks.day_senders || new.sender_id) x)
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
            then (select count(distinct x) from unnest(public.chat_streaks.day_senders || new.sender_id) x)
          else 1
        end
      ) >= 2 then v_today
      else public.chat_streaks.completed_date
    end,
    updated_at = now();

  return new;
end;
$$;
revoke all on function public.update_chat_streak_after_message() from public, anon, authenticated;
drop trigger if exists messages_update_chat_streak on public.messages;
create trigger messages_update_chat_streak
after insert on public.messages
for each row execute function public.update_chat_streak_after_message();
