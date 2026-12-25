import { describe, expect, it } from "vitest";
import {
  aiBlockReason,
  aiBlockScope,
  aiLimits,
  estimateCostUsd,
  estimateTokens,
  quotaHitLogEntry,
  quotaResetMessage,
} from "../api/aiGuard";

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
    expect(aiBlockReason({ ...ok, userToday: 50 }, limits)).toMatch(
      /Today's free questions for your account are used up.*resets at midnight IST \(12:00 AM Asia\/Kolkata\).*stay saved.*twigora\.vercel\.app\/waitlist\?utm_source=twigora&utm_medium=quota_message&utm_campaign=beta_capacity/,
    ));
  it("global kill-switch: count cap and cost cap both block", () => {
    expect(aiBlockReason({ ...ok, globalToday: 90 }, limits)).toMatch(
      /^Today's beta capacity is full\. It resets at midnight IST \(12:00 AM Asia\/Kolkata\).*spots are limited and first-come/,
    );
    expect(aiBlockReason({ ...ok, globalCostTodayUsd: 5 }, limits)).toMatch(
      /Today's beta capacity is full.*midnight IST.*quiz|checklist/,
    );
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

describe("quota overflow logging decision", () => {
  it("scope: minute/user/global/null", () => {
    expect(aiBlockScope(ok, limits)).toBeNull();
    expect(aiBlockScope({ ...ok, userLastMinute: 10 }, limits)).toBe("minute");
    expect(aiBlockScope({ ...ok, userToday: 50 }, limits)).toBe("user");
    expect(aiBlockScope({ ...ok, globalToday: 90 }, limits)).toBe("global");
    expect(aiBlockScope({ ...ok, globalCostTodayUsd: 5 }, limits)).toBe("global");
  });
  it("log entry: scope/status/time/user, no chat text fields", () => {
    const e = quotaHitLogEntry({
      scope: "global",
      userId: "u-1",
      requestId: "r-1",
      action: "chat",
      at: new Date("2026-12-24T10:00:00Z"),
    });
    expect(e).toEqual({
      event: "quota_hit",
      scope: "global",
      status: "quota_blocked_global",
      userId: "u-1",
      request_id: "r-1",
      action: "chat",
      at: "2026-12-24T10:00:00.000Z",
    });
    expect(JSON.stringify(e)).not.toMatch(/prompt|message|content|chat text/i);
    expect(quotaHitLogEntry({ scope: "user", userId: "u-2" }).status).toBe("quota_blocked_user");
  });
  it("quota message: IST reset + next step + waitlist link, no mailto", () => {
    for (const scope of ["user", "global"] as const) {
      const m = quotaResetMessage(scope);
      expect(m).toContain("resets at midnight IST (12:00 AM Asia/Kolkata)");
      expect(m).toContain("spots are limited and first-come");
      expect(m).not.toMatch(/limit exceeded|email you/i);
      expect(m).toContain(
        "https://twigora.vercel.app/waitlist?utm_source=twigora&utm_medium=quota_message&utm_campaign=beta_capacity",
      );
      expect(m).not.toContain("mailto:");
      expect(m).toMatch(/quiz|checklist/);
    }
  });
});
