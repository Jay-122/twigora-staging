# Twigora quality / safety net (22 Dec 2026)

Free tools only. Jay rule: pehle seekho, phir banao — har bade change ke
baad ye checks, bina iske "ho gaya" nahi.

## Ek command me sab

```bash
npm run check   # typecheck + lint + format:check + unit tests + build
node scripts/check-bundle.mjs   # first-load JS gzip budget (350 KB)
node --import ./qa/register-typescript.mjs --test qa/api-smoke.mts qa/focus-api-smoke.mts qa/focus-smoke.ts
```

- **ESLint** (`eslint.config.js`): React Hooks rules error hai (QuizCard
  conditional-hooks bug isi se pakda/fix hua). Legacy `any`/compiler
  advisories warning hai — App.tsx feature folders me split hote hi
  error banenge. Naya code zero warning rakho.
- **Prettier**: sab files formatted, sirf legacy `src/App.tsx` +
  `api/actions.ts` `.prettierignore` me hai (ek giant diff real changes
  chhupa deta). Split hote hi wahan se hatao.
- **Vitest** (`tests/`): aiGuard rate-limit/cost, roadmap identity,
  textUtils, goal periods (week rollover), ErrorBoundary + axe
  accessibility (0 violations). Playwright E2E GitHub Actions me alag hai.
- **ErrorBoundary** (`src/components/ErrorBoundary.tsx`): crash = retry
  screen, white screen nahi. Spinner icon nahi (Jay rule).
- **Bundle budget**: vendor code-split (react/query/supabase/icons),
  pdfjs lazy. First-load JS ~213 KB gzip / 350 KB budget.

## Backend guard (api/aiGuard.ts + api/actions.ts)

- Rate limit: 10 AI calls/min/user, 50/user/day, 90 global/day (Groq free ~100/day ke andar),
  $5/day estimated cost cap. Sab env se badal sakte ho
  (`AI_RATE_LIMIT_PER_MINUTE`, `AI_DAILY_LIMIT_PER_USER`,
  `AI_GLOBAL_DAILY_LIMIT`, `AI_DAILY_COST_CAP_USD`).
- Har AI call log: request-id, action, provider/model, latency,
  token estimate, cost estimate — Vercel structured log +
  `ai_usage_log` table. Chat/file text kabhi log nahi hota.
- **Migration chalana hai**: Supabase SQL Editor me
  `supabase/migrations/20261222034000_ai_usage_log.sql`
  (additive, idempotent, koi delete nahi; table server-only RLS).
  Migration se pehle deploy ho jaye toh guard purane daily counter par
  fallback karta hai — chat tootta nahi, sirf per-minute/global cap
  tab tak nahi lagta.
- Limit hit = HTTP 429 + saaf English message (today's free limit, kal phir try karo), chat me dikhta hai.

## Sentry (ready, DSN dalte hi on)

1. sentry.io free project banao (React).
2. Vercel env me `VITE_SENTRY_DSN` dalo (Preview + Production jab ho).
3. Redeploy. DSN khaali = Sentry code bundle me aata hi nahi.
   Request body strip hota hai — chat text Sentry ko nahi jata.

## CI (GitHub Actions)

`.github/workflows/quality.yml` (typecheck/lint/format/test/build/bundle),
`.github/workflows/security.yml` (Gitleaks secret scan + CodeQL),
`.github/dependabot.yml` (weekly npm + actions updates).

**Deploy note:** purana import flow rsync me `.github/` exclude karta hai
(Playwright workflow bachane ke liye), isliye ye teen files repo me
alag se copy/commit karni hongi — package zip me `.github/` included hai.

## Abhi baki (honest limits)

- App.tsx abhi bhi ek badi file hai; feature-folder split agla kaam hai.
- Rate limit DB-count based hai (serverless-safe, free). Bahut zyada
  traffic par Upstash Redis sliding window better hoga.
- Cost estimate chars/4 token guess hai — cap ke liye theek, billing
  ke liye nahi. Asli token usage provider response se baad me jodein.
- Lighthouse asli public link par deploy ke baad chalao; local number
  setup-page ka hota hai, app ka nahi.
