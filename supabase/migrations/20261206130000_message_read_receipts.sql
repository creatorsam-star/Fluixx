create table if not exists public.message_receipts (
  message_id uuid not null references public.messages(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (message_id, recipient_id)
);
create index if not exists message_receipts_recipient_read_idx on public.message_receipts(recipient_id, read_at desc);
alter table public.message_receipts enable row level security;
drop policy if exists "recipients and senders read message receipts" on public.message_receipts;
create policy "recipients and senders read message receipts" on public.message_receipts for select to authenticated
using (recipient_id = (select auth.uid()) or exists (select 1 from public.messages m where m.id = message_id and m.sender_id = (select auth.uid())));
drop policy if exists "recipients mark incoming messages read" on public.message_receipts;
create policy "recipients mark incoming messages read" on public.message_receipts for insert to authenticated
with check (recipient_id = (select auth.uid()) and exists (
 select 1 from public.messages m join public.conversation_members cm on cm.conversation_id = m.conversation_id
 where m.id = message_id and m.sender_id <> (select auth.uid()) and cm.user_id = (select auth.uid())
));
grant select, insert on public.message_receipts to authenticated;
