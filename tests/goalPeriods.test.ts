import { describe, expect, it } from "vitest";
import { editableGoalPeriod, goalPeriodBounds, goalWeekStart, selectGoals, type GoalItem } from "../src/goalPeriods";

describe("goal periods (This week refreshes week by week)", () => {
  it("week starts Monday", () => {
    expect(goalWeekStart("2026-12-21")).toBe("2026-12-21"); // Monday
    expect(goalWeekStart("2026-12-22")).toBe("2026-12-21"); // Tuesday -> same Monday
    expect(goalWeekStart("2026-12-27")).toBe("2026-12-21"); // Sunday -> same Monday
    expect(goalWeekStart("2026-12-28")).toBe("2026-12-28"); // next Monday = new week
  });
  it("bounds in IST", () => {
    const b = goalPeriodBounds(new Date("2026-12-22T10:00:00+05:30"), "Asia/Kolkata");
    expect(b).toEqual({ today: "2026-12-22", week: "2026-12-21", lastWeek: "2026-12-14" });
  });
  it("selectGoals separates today/week/lastWeek/all", () => {
    const goals: GoalItem[] = [
      { id: 1, title: "today", done: false, period: "day", periodDate: "2026-12-22" },
      { id: 2, title: "week", done: false, period: "week", periodDate: "2026-12-21" },
      { id: 3, title: "old", done: true, period: "week", periodDate: "2026-12-14" },
    ];
    const cal = { today: "2026-12-22", week: "2026-12-21", lastWeek: "2026-12-14" };
    expect(selectGoals(goals, "today", cal).map((g) => g.id)).toEqual([1]);
    expect(selectGoals(goals, "week", cal).map((g) => g.id)).toEqual([2]);
    expect(selectGoals(goals, "lastWeek", cal).map((g) => g.id)).toEqual([3]);
    expect(selectGoals(goals, "all", cal)).toHaveLength(3);
  });
  it("only today/this-week are editable", () => {
    expect(editableGoalPeriod("today")).toBe("day");
    expect(editableGoalPeriod("week")).toBe("week");
    expect(editableGoalPeriod("lastWeek")).toBeNull();
    expect(editableGoalPeriod("all")).toBeNull();
  });
});
