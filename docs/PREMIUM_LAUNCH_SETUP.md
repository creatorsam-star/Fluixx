# FLUIXX launch Premium promotion setup

The promotion is deliberately closed by default. Do not open it until public launch rules and support arrangements are published.

## Configure the promotion window

1. Open the dedicated FLUIXX Supabase project.
2. Open SQL Editor.
3. Set the exact launch and closing timestamps in UTC. The period should be the first calendar month after the public launch date.
4. Run:

```sql
update private.premium_launch_config
set launch_at = '2027-01-01T00:00:00Z',
    ends_at = '2027-02-01T00:00:00Z',
    updated_at = now()
where singleton = true;
```

Replace the example timestamps with the actual approved launch window. Do not run the example dates as-is unless they are the intended launch period.

## Rules enforced by the database

- The first five eligible unique accounts receive lifetime Premium.
- The next ten eligible unique accounts receive one month.
- A user must have a confirmed email, a profile with username and display name, and at least one post, comment, like or accepted follow.
- One claim per Auth account.
- A database advisory lock serializes claims to prevent more than 15 awards.
- Users can read only their own entitlement; clients cannot write entitlement records.

## Before launch

- Review the exact eligibility language and publish it in the app and public rules.
- Review anti-abuse measures for duplicate or fraudulent accounts.
- Do not promise the paid subscription until billing, cancellations, refunds, taxes and support are implemented.
- Do not claim that every planned Premium feature is currently available.
- Never expose service-role keys or edit entitlement rows from the mobile app.
