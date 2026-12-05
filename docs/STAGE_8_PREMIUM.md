# Stage 8 — Premium foundation

**Status: entitlement and launch-promotion foundation implemented. Billing and most Premium product features are not active.**

## Implemented

- `public.premium_entitlements` stores server-controlled Premium status and dates.
- Row Level Security allows a signed-in user to read only their own entitlement. The client has no INSERT, UPDATE or DELETE permission.
- `public.claim_launch_premium()` is a SECURITY INVOKER RPC wrapper around a private SECURITY DEFINER function.
- The private claim operation checks:
  - Authenticated account and confirmed email.
  - Completed username and display name.
  - At least one meaningful social action: a post, comment, like or accepted follow.
  - An active launch window configured by the project owner.
  - One reward per account.
- An advisory transaction lock serializes claims so concurrent users cannot exceed the 5 lifetime + 10 one-month reward limit.
- Premium screen and profile entry point display entitlement and the launch promotion.
- Planned subscription price is US$2/month, but no payment processor, billing credentials or paid services have been enabled.

## Promotion rules

- Reward positions 1–5: lifetime Premium.
- Reward positions 6–15: one month of Premium.
- Eligibility: verified email, completed profile and at least one meaningful social action.
- The promotion is not open until the project owner configures the launch window.
- The database stores a permanent claim record so one account cannot claim twice.
- Before public announcement, publish the exact launch dates, qualifying actions and anti-abuse rules.

## Not implemented / not yet available

- Card or bank-transfer checkout, recurring billing, receipts, cancellations, refunds, tax handling and subscription webhooks.
- Premium feature enforcement across the app. This screen records entitlement; it does not yet unlock every feature listed below.
- AI generation, AI chatbot, AI voice assistant, paid model integrations or AI usage-credit system.
- Message Rescue, screenshot alerts, private album encryption, video-call recording, livestreaming and location/map features.
- App Store / Google Play billing.

## Cost and safety

- Do not enable paid billing or AI providers without explicit approval and a documented cost limit.
- Never store card data directly. Use a compliant payment provider if billing is introduced.
- Keep core safety and basic privacy free.
- Do not advertise features as available until they are built, tested and enforced server-side.
- Free hosting and database tiers have usage caps; there is no guarantee of zero cost at scale.
