# FLUIXX trusted staff setup

## Assign the first moderator

Do this only after the intended staff member has registered and verified their FLUIXX account.

1. Open the FLUIXX Supabase project.
2. Open **SQL Editor**.
3. Find the staff member's Auth user UUID in **Authentication → Users**.
4. Replace the example UUID below with that exact UUID and run the statement:

```sql
update auth.users
set raw_app_meta_data =
  coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"moderator"}'::jsonb
where id = '00000000-0000-0000-0000-000000000000'::uuid;
```

5. Ask the moderator to sign out and sign back in so their JWT receives the trusted app-metadata claim.
6. The **Open moderation queue** button will appear in their Profile screen.

Only project owners should perform this operation. Never set `role` through the mobile app, a profile field, or `user_metadata`. The moderator queue and database policies read the trusted `app_metadata.role` claim.

## Revoke moderator access

Replace the UUID and run:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) - 'role'
where id = '00000000-0000-0000-0000-000000000000'::uuid;
```

The user must sign out and sign back in. For urgent removal, also revoke their sessions through trusted Auth administration.

## Important

- Do not assign moderator to the public/test account used by ordinary users.
- Do not put service-role keys in the app, GitHub, screenshots or chat.
- Keep at least two trusted project owners/admins able to revoke staff access.
