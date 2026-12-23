import { describe, expect, it } from "vitest";
import { aiBlockReason, aiLimits, estimateCostUsd, estimateTokens } from "../api/aiGuard";

const limits = aiLimits({});
const ok = { userLastMinute: 0, userToday: 0, globalToday: 0, globalCostTodayUsd: 0 };

describe("aiLimits defaults protect free quota", () => {
  it("defaults: 10/min, 50/user/day, 90 global/day, $5 cost cap", () => {
    expect(limits).toEqual({ perMinute: 10, perUserDaily: 50, globalDaily: 90, dailyCostCapUsd: 5 });
  });
  it("env overrides win, junk env falls back", () => {
    expect(aiLimits({ AI_DAILY_LIMIT_PER_USER: "200" }).perUserDaily).toBe(200);
    expect(aiLimits({ AI_DAILY_LIMIT_PER_USER: "abc" }).perUserDaily).toBe(50);
    expect(aiLimits({ AI_DAILY_LIMIT_PER_USER: "-1" }).perUserDaily).toBe(50);
  });
});

describe("aiBlockReason", () => {
  it("allows normal use", () => expect(aiBlockReason(ok, limits)).toBeNull());
  it("blocks burst over per-minute limit", () =>
    expect(aiBlockReason({ ...ok, userLastMinute: 10 }, limits)).toMatch(/wait a minute/));
  it("blocks user over daily limit with a clear English message", () =>
    expect(aiBlockReason({ ...ok, userToday: 50 }, limits)).toMatch(/today's free question limit.*tomorrow/));
  it("global kill-switch: count cap and cost cap both block", () => {
    expect(aiBlockReason({ ...ok, globalToday: 90 }, limits)).toMatch(/today's free limit.*tomorrow/);
    expect(aiBlockReason({ ...ok, globalCostTodayUsd: 5 }, limits)).toMatch(/today's free limit.*tomorrow/);
  });
});

describe("cost estimation", () => {
  it("tokens ~ chars/4, minimum 1", () => {
    expect(estimateTokens(400)).toBe(100);
    expect(estimateTokens(0)).toBe(1);
  });
  it("cost grows with size and respects env price", () => {
    expect(estimateCostUsd(4000, 4000)).toBeGreaterThan(0);
    expect(estimateCostUsd(4000, 0, { AI_INPUT_USD_PER_1M_TOKENS: "1000" })).toBeCloseTo(1);
  });
});
