# Twigora — beta (standalone)

Sub-chat branches, Projects/files AI remembers, Roadmap mode (1 → 1.1 → 1.1.1
folder lessons + exercises), custom daily checklist, Dashboard/streak, quiz.
Design: dark olive-gold/lime, leaf logo, background image. System labels
English; AI replies in the user's language; user names never translated.

## Architecture

- **Frontend:** Vite + React (ported `src/App.tsx` from the Muse Space) on Vercel.
- **Auth + DB:** Supabase Auth (email/password) + Postgres. Every table has
  `user_id`; RLS policies + server-side JWT verification = per-user isolation.
- **API:** one Vercel serverless function `api/actions.ts` dispatching the
  same actions as before (getState, sendMessage, openSubChat, createRoadmap…).
- **AI:** server env `GROQ_API_KEY` (model `openai/gpt-oss-120b`) or Gemini.
  App-managed keys are configured only in server environment variables and never returned to the browser.
  Optional personal keys are stored server-side; production-grade encryption at rest is not included.
  Without a key, replies are clearly
  labelled Demo. Fair-use/smart routing and Razorpay come after beta proof.
- **Cover images:** beta shows gradient/icon covers (no image-gen API wired);
  `image_url` columns exist for later.

## Deploy steps (Jay — accounts are yours, ~15 min)

1. **Supabase** (supabase.com): New project (free tier) → SQL Editor → paste
   `supabase/schema.sql` → Run. Then Settings → API: copy Project URL,
   `anon` key, and `service_role` key. Authentication → Providers → Email:
   keep enabled (turn off "Confirm email" for a frictionless beta, optional).
2. **GitHub:** push this folder to a new private repo (no `.env` — it's gitignored).
3. **Vercel** (vercel.com): Add New → Project → import the repo. Framework
   preset: Vite. Before deploying, add Environment Variables:
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (browser-safe)
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (server-only)
   - `GROQ_API_KEY` (paste your Groq key here only), `AI_PROVIDER=groq`,
     `AI_MODEL=openai/gpt-oss-120b`
4. Deploy. Open the `*.vercel.app` link, create your account, test:
   new chat → reply, sub-chat branch, roadmap → folder → lesson, checklist
   tick, second account sees none of the first account's data.
5. Supabase Auth → URL Configuration: set Site URL to the Vercel URL.
6. Domain later: buy `twigora.in` (registrar), add in Vercel → Domains.
   Trademark check still pending — do it before selling.

## Existing installations

Apply `supabase/migrations/20261220_ai_settings_server_only.sql` to revoke browser-role
access to AI credential storage before deploying this code. When using Gemini, explicitly
set `AI_PROVIDER=gemini` and a compatible `AI_MODEL`.

## Local dev

```bash
cp .env.example .env.local   # fill your own Supabase values
npm install
npm run dev                  # UI only; /api/actions needs `vercel dev`
npm run build                # production build check
```

## Costs (honest)

Beta on free tiers: ₹0. Paid hosting (~₹4,200/mo Vercel Pro + Supabase Pro)
and Razorpay only after 20–50 beta users prove usage / willingness to pay
₹199. Pricing page is demo — payment is NOT live.

## 22 Dec ChatGPT-parity update

Added pin/archive chats, chat file attach (TXT/Markdown/CSV/JSON/text-based PDF),
Stop, Regenerate, custom instructions, data download, delete account, Help,
voice input and read aloud. Existing installations should apply
`supabase/migrations/20261222031100_chat_parity.sql` in Supabase SQL Editor.
The frontend keeps pin/archive/custom instructions locally until that migration
runs, so deploying first will not break; cross-device sync needs the migration.
Scanned/image PDFs are not OCR-read. Voice depends on browser support (Chrome
best). Stop aborts the browser request; if the server already finished, the
reply may still appear after refresh.
