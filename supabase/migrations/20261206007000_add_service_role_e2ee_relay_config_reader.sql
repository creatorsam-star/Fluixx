create or replace function public.get_e2ee_relay_config()
returns jsonb
language sql
security definer
set search_path = ''
as $function$
  select decrypted_secret::jsonb
  from vault.decrypted_secrets
  where name = 'fluixx_e2ee_relay_config'
  limit 1;
$function$;
revoke all on function public.get_e2ee_relay_config() from public, anon, authenticated;
grant execute on function public.get_e2ee_relay_config() to service_role;