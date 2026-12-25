# Twigora waitlist — deploy order + capacity/spend notes (25 Dec 2026 framing update)

## Deploy order (migration FIRST)

1. Jay runs `supabase/migrations/20261224210000_waitlist.sql` in Supabase
   Dashboard → SQL Editor (additive, idempotent, no deletes). It creates
   `public.waitlist` with RLS on and **no client access** — only the server
   API (service role) can read/write it. The list is never exposed publicly.
   The 25 Dec version of the migration also adds `utm_source` /
   `utm_medium` / `utm_campaign` columns (each ≤100 chars, validated
   server-side); re-running it is safe even if an earlier version ran.
2. Then deploy this code package (GitHub PR → main = Production, as usual).
3. If code deploys before the migration, nothing breaks: the form returns a
   friendly "waitlist is not open yet" error until the table exists.

No new env vars are required. Optional: `WAITLIST_PER_IP_PER_HOUR` (default
5), `WAITLIST_GLOBAL_PER_HOUR` (default 200), `WAITLIST_IP_HASH_SALT`.

Abuse basics built in: server-side email validation, honeypot field,
per-IP (hashed, salted) + global hourly rate limits, unique email with a
friendly "already on the list" response, insert-only public action, no list
endpoint. Each entry stores email, source (landing/quota/direct), UTM
campaign tags from the link, hashed IP, and sign-up timestamp — no queue
position. A duplicate sign-up keeps the original entry/timestamp and only
backfills UTM tags that were missing.
Honest framing (25 Dec): there is NO automatic email sending, so copy
promises no email and no reserved spot. Confirmation: "You're on the list.
Today's free beta capacity is full and resets at midnight IST. Please try
again after the reset — spots are limited and first-come." Purpose line
under the email field: "Only for Twigora capacity updates. No spam."
Quota message headline: "Today's beta capacity is full" + midnight-IST
reset + waitlist link carrying
`utm_source=twigora&utm_medium=quota_message&utm_campaign=beta_capacity`.
Privacy copy matches: email + source/UTM/timestamp only for capacity
updates and knowing which posts bring people; never sold; deletion by
emailing the contact address.

## Hard cap / spend at 500/day (Jay decision pending — defaults unchanged)

Current defaults (`api/aiGuard.ts`, env-tunable): 10/min/user, 50/user/day,
**90 global/day** (`AI_GLOBAL_DAILY_LIMIT`), **$5/day estimated cost cap**
(`AI_DAILY_COST_CAP_USD`). The guard blocks on whichever cap hits first.

If Jay sets `AI_GLOBAL_DAILY_LIMIT=500` in Vercel and leaves the cost cap at
$5: up to 500 successful replies/day, but estimated AI spend still stops at
~$5/day (~$150/month), because the cost cap blocks independently. Raising
real spend requires raising BOTH values deliberately.

Caveats: cost is an estimate (chars/4 tokens × env prices
`AI_INPUT_USD_PER_1M_TOKENS`/`AI_OUTPUT_USD_PER_1M_TOKENS`, defaults
0.59/0.79), a retry inside one reply is not metered separately, and parallel
requests can overshoot slightly. Treat $5/day as an approximate ceiling, not
exact billing. Note the free Groq quota (~100/day) would still 429 first
unless a paid Groq plan is active.

## Token-average data available (code/schema only, live DB not accessed)

`public.ai_usage_log` rows carry: `prompt_tokens_est`,
`completion_tokens_est`, `est_cost_usd`, `status` (`ok` /
`quota_blocked_user` / `quota_blocked_global` / `error`), `provider`,
`model`, `action`, `latency_ms`, `created_at`, `user_id`, `request_id`.
Average tokens/reply when needed:

```sql
select avg(prompt_tokens_est), avg(completion_tokens_est), avg(est_cost_usd), count(*)
from public.ai_usage_log where status = 'ok';
```
