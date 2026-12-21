export type GoalPeriod = "day" | "week";
export type GoalRange = "today" | "week" | "lastWeek" | "all";
export type GoalItem = { id: number; title: string; done: boolean; period: GoalPeriod; periodDate: string };
export const defaultGoalTimeZone = "Asia/Kolkata";
export const goalRangeLabels: Record<GoalRange, string> = {
  today: "Today",
  week: "This week",
  lastWeek: "Last week",
  all: "All time",
};

const formatters = new Map<string, Intl.DateTimeFormat>();
function dateFormatter(timeZone: string) {
  const cached = formatters.get(timeZone);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  if (formatters.size >= 32) formatters.clear();
  formatters.set(timeZone, formatter);
  return formatter;
}
export function localGoalTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || defaultGoalTimeZone;
}
export function goalDate(date: Date, timeZone = localGoalTimeZone()): string {
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = dateFormatter(timeZone);
  } catch {
    formatter = dateFormatter(defaultGoalTimeZone);
  }
  const values = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}
function shiftDate(key: string, days: number): string {
  // Work on date-only keys in UTC so DST doesn't change the calendar arithmetic.
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export function goalWeekStart(key: string): string {
  const weekday = new Date(`${key}T00:00:00Z`).getUTCDay();
  return shiftDate(key, -((weekday + 6) % 7));
}
export function goalPeriodDate(period: GoalPeriod, now: Date, timeZone: string): string {
  const day = goalDate(now, timeZone);
  return period === "day" ? day : goalWeekStart(day);
}
export function editableGoalPeriod(range: GoalRange): GoalPeriod | null {
  return range === "today" ? "day" : range === "week" ? "week" : null;
}
export function goalPeriodBounds(now = new Date(), timeZone = localGoalTimeZone()) {
  const today = goalDate(now, timeZone);
  const week = goalWeekStart(today);
  return { today, week, lastWeek: shiftDate(week, -7) };
}
export function selectGoals(goals: GoalItem[], range: GoalRange, calendar = goalPeriodBounds()): GoalItem[] {
  return goals
    .filter(
      (goal) =>
        range === "all" ||
        ((range === "today" ? goal.period === "day" : goal.period === "week") && goal.periodDate === calendar[range]),
    )
    .sort((a, b) => Number(a.done) - Number(b.done) || b.id - a.id);
}
