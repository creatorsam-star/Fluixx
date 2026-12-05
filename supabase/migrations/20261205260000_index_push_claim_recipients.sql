create index if not exists call_push_delivery_claims_recipient_idx
  on private.call_push_delivery_claims (recipient_id);
create index if not exists chat_push_delivery_claims_recipient_idx
  on private.chat_push_delivery_claims (recipient_id);
