-- Enforce the same profile field rules at the database boundary as in the app.
alter table public.profiles
  add constraint profiles_username_format_check
  check (username ~ '^[a-z0-9_]{3,20}$'),
  add constraint profiles_display_name_length_check
  check (char_length(btrim(display_name)) between 1 and 40),
  add constraint profiles_bio_length_check
  check (char_length(bio) <= 160);
