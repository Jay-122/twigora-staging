// Pure AI guard helpers: rate limits + cost estimation. No DB/network here,
// so every rule is unit-testable (tests/aiGuard.test.ts). The DB-backed
// enforcement lives in api/actions.ts and fails open to the old daily
// counter if the ai_usage_log migration has not been run yet.

export type AiLimits = {
  perMinute: number;
  perUserDaily: number;
  globalDaily: number;
  dailyCostCapUsd: number;
};

const num = (raw: string | undefined, fallback: number) => {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

/** Env-tunable caps. Defaults protect the free Groq quota during beta. */
export function aiLimits(env: Record<string, string | undefined> = process.env): AiLimits {
  return {
    perMinute: num(env.AI_RATE_LIMIT_PER_MINUTE, 10),
    perUserDaily: num(env.AI_DAILY_LIMIT_PER_USER, 50),
    globalDaily: num(env.AI_GLOBAL_DAILY_LIMIT, 90),
    dailyCostCapUsd: num(env.AI_DAILY_COST_CAP_USD, 5),
  };
}

export type UsageSnapshot = {
  userLastMinute: number;
  userToday: number;
  globalToday: number;
  globalCostTodayUsd: number;
};

/** Returns a user-facing block message, or null when the call may proceed. */
export function aiBlockReason(usage: UsageSnapshot, limits: AiLimits): string | null {
  if (usage.userLastMinute >= limits.perMinute) return "Too many questions too fast — wait a minute and try again.";
  if (usage.userToday >= limits.perUserDaily)
    return "You have reached today's free question limit. Please try again tomorrow.";
  if (usage.globalToday >= limits.globalDaily || usage.globalCostTodayUsd >= limits.dailyCostCapUsd)
    return "Twigora has reached today's free limit. Please try again tomorrow.";
  return null;
}

/** Rough token estimate (chars/4) — good enough for a cost cap, not billing. */
export const estimateTokens = (chars: number) => Math.max(1, Math.ceil(chars / 4));

/**
 * Estimated USD cost. Price per 1M tokens is env-tunable because provider
 * pricing changes; default is a conservative blended guess, labelled
 * "estimate" everywhere it is shown/logged.
 */
export function estimateCostUsd(
  promptChars: number,
  completionChars: number,
  env: Record<string, string | undefined> = process.env,
): number {
  const inputPer1M = num(env.AI_INPUT_USD_PER_1M_TOKENS, 0.59);
  const outputPer1M = num(env.AI_OUTPUT_USD_PER_1M_TOKENS, 0.79);
  return (
    (estimateTokens(promptChars) / 1_000_000) * inputPer1M + (estimateTokens(completionChars) / 1_000_000) * outputPer1M
  );
}

/** Structured one-line JSON log (Vercel logs + ai_usage_log table). */
export function aiLogLine(entry: Record<string, unknown>): string {
  return JSON.stringify({ scope: "twigora", ...entry });
}
