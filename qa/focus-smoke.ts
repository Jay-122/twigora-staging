import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultGoalTimeZone, editableGoalPeriod, goalDate, goalPeriodBounds, goalPeriodDate, selectGoals, type GoalItem } from "../src/goalPeriods";

test("day and week keys honor the local midnight and Monday boundary", () => {
  const now = new Date("2026-12-20T19:02:00Z");
  assert.deepEqual(goalPeriodBounds(now, "Asia/Kolkata"), {
    today: "2026-12-21", week: "2026-12-21", lastWeek: "2026-12-14",
  });
  assert.deepEqual(goalPeriodBounds(now, "America/Los_Angeles"), {
    today: "2026-12-20", week: "2026-12-14", lastWeek: "2026-12-07",
  });
  assert.equal(goalDate(now, "invalid/time-zone"), goalDate(now, defaultGoalTimeZone));
  assert.equal(goalPeriodDate("day", now, "Asia/Kolkata"), "2026-12-21");
  assert.equal(goalPeriodDate("week", now, "America/Los_Angeles"), "2026-12-14");
});

test("week arithmetic works across year and DST boundaries", () => {
  assert.equal(goalPeriodDate("week", new Date("2027-01-01T12:00:00Z"), "UTC"), "2026-12-28");
  assert.deepEqual(goalPeriodBounds(new Date("2026-03-09T06:59:00Z"), "America/Los_Angeles"), {
    today: "2026-03-08", week: "2026-03-02", lastWeek: "2026-02-23",
  });
});

test("daily toggles cannot change weekly completion, and history remains visible", () => {
  const calendar = { today: "2026-12-21", week: "2026-12-21", lastWeek: "2026-12-14" };
  const goals: GoalItem[] = [
    { id: 1, title: "Yesterday", done: true, period: "day", periodDate: "2026-12-20" },
    { id: 2, title: "Read notes", done: false, period: "day", periodDate: "2026-12-21" },
    { id: 3, title: "Mock interview", done: false, period: "week", periodDate: "2026-12-21" },
    { id: 4, title: "Old weekly goal", done: true, period: "week", periodDate: "2026-12-14" },
  ];
  assert.deepEqual(selectGoals(goals, "today", calendar).map((g) => g.id), [2]);
  assert.deepEqual(selectGoals(goals, "week", calendar).map((g) => g.id), [3]);
  assert.deepEqual(selectGoals(goals, "lastWeek", calendar).map((g) => g.id), [4]);
  assert.deepEqual(selectGoals(goals, "all", calendar).map((g) => g.id), [3, 2, 4, 1]);
  const before = selectGoals(goals, "week", calendar).filter((g) => g.done).length;
  goals[1].done = true;
  assert.equal(selectGoals(goals, "today", calendar).filter((g) => g.done).length, 1);
  assert.equal(selectGoals(goals, "week", calendar).filter((g) => g.done).length, before);
  assert.deepEqual(["today", "week", "lastWeek", "all"].map((range) => editableGoalPeriod(range as any)), ["day", "week", null, null]);
});
