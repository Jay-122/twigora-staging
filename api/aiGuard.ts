// Pure AI guard helpers: rate limits + cost estimation. No DB/network here,
// so every rule is unit-testable (tests/aiGuard.test.ts). The DB-backed
// enforcement lives in api/actions.ts and fails open to the old daily
// counter if the ai_usage_log migration has not been run yet.

import { FREE_QUESTIONS_PER_DAY } from "../src/beta.js";
import { CONTACT_EMAIL } from "../src/contact.js";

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
    perUserDaily: num(env.AI_DAILY_LIMIT_PER_USER, FREE_QUESTIONS_PER_DAY),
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

/**
 * Quota-exceeded message: always names the reset time (daily counters run
 * on Asia/Kolkata dates in api/actions.ts todayKey) and a next step, so
 * hitting the cap is never a dead end.
 */
export function quotaResetMessage(scope: "user" | "global"): string {
  const who =
    scope === "user"
      ? "You have reached today's free question limit"
      : "Twigora's free beta has reached today's shared daily capacity";
  return `${who}. It resets at 12:00 AM Asia/Kolkata (midnight IST) — please try again after that. Your chats, projects and roadmaps stay saved; meanwhile you can revise saved lessons, take a quiz, or tick off your checklist. Want a heads-up when capacity opens? Email ${CONTACT_EMAIL} with subject "Twigora beta notify" (mailto:${CONTACT_EMAIL}?subject=Twigora%20beta%20notify).`;
}

export type AiBlockScope = "minute" | "user" | "global";

/** Which limit blocks this call, or null when it may proceed. */
export function aiBlockScope(usage: UsageSnapshot, limits: AiLimits): AiBlockScope | null {
  if (usage.userLastMinute >= limits.perMinute) return "minute";
  if (usage.userToday >= limits.perUserDaily) return "user";
  if (usage.globalToday >= limits.globalDaily || usage.globalCostTodayUsd >= limits.dailyCostCapUsd) return "global";
  return null;
}

/** Returns a user-facing block message, or null when the call may proceed. */
export function aiBlockReason(usage: UsageSnapshot, limits: AiLimits): string | null {
  const scope = aiBlockScope(usage, limits);
  if (scope === "minute") return "Too many questions too fast — wait a minute and try again.";
  if (scope === "user" || scope === "global") return quotaResetMessage(scope);
  return null;
}

/**
 * Overflow log entry for a quota hit (global/per-user daily caps only;
 * per-minute bursts are not logged). No chat text ever — scope, time and
 * the same user id existing usage logs carry. `status` fits the existing
 * ai_usage_log.status text column, so no migration is needed; enforcement
 * counts only status="ok" rows, so these rows never consume quota.
 */
export function quotaHitLogEntry(args: {
  scope: "user" | "global";
  userId: string;
  requestId?: string | null;
  action?: string | null;
  at?: Date;
}) {
  return {
    event: "quota_hit",
    scope: args.scope,
    status: `quota_blocked_${args.scope}`,
    userId: args.userId,
    request_id: args.requestId ?? null,
    action: args.action ?? null,
    at: (args.at ?? new Date()).toISOString(),
  };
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
