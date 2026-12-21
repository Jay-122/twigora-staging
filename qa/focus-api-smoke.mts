import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { test } from "node:test";
import { fixture } from "./fixture-middleware.ts";
import { goalPeriodBounds, selectGoals } from "../src/goalPeriods.ts";

let middleware: (req: any, res: any, next: () => void) => Promise<void>;
(fixture().configureServer as any)({ middlewares: { use(fn: typeof middleware) { middleware = fn; } } });
globalThis.fetch = async (input, init) => {
  const original = new Request(input, init);
  const body = await original.text();
  const request = Object.assign(Readable.from(body ? [Buffer.from(body)] : []), {
    url: original.url, method: original.method, headers: Object.fromEntries(original.headers),
  });
  return new Promise<Response>((resolve, reject) => {
    let status = 200;
    let headers: HeadersInit = {};
    void middleware(request, {
      writeHead(value: number, h: HeadersInit) { status = value; headers = h; },
      end(value: string | undefined) { resolve(new Response(value, { status, headers })); },
    }, () => reject(new Error("Unexpected fixture path")));
  });
};

test("real Twigora goal actions preserve Today, This week and state after reload", async () => {
  const origin = "http://127.0.0.1:4173";
  const auth = await fetch(origin + "/fixture/auth/v1/token?grant_type=password", {
    method: "POST", body: JSON.stringify({ email: "tester@example.test", password: "TwigoraFixture123" }),
  });
  assert.equal(auth.status, 200);
  const token = (await auth.json()).access_token;
  const action = async (name: string, args: object = {}) => {
    const r = await fetch(origin + "/api/actions", {
      method: "POST", body: JSON.stringify({ action: name, args }),
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    });
    const result = await r.json();
    assert.equal(r.status, 200, JSON.stringify(result));
    return result;
  };
  const timeZone = "Asia/Kolkata";
  const calendar = goalPeriodBounds(new Date(), timeZone);
  const daily = await action("addChecklistItem", { title: "Read two pages", period: "day", timeZone });
  const weekly = await action("addChecklistItem", { title: "Take a mock interview", period: "week", timeZone });
  assert.equal(daily.periodDate, calendar.today);
  assert.equal(weekly.periodDate, calendar.week);
  await action("toggleChecklistItem", { nodeId: daily.id, done: true });
  let state = await action("getState");
  assert.deepEqual(selectGoals(state.checklistItems, "today", calendar).map((g) => [g.id, g.done]), [[daily.id, true]]);
  assert.deepEqual(selectGoals(state.checklistItems, "week", calendar).map((g) => [g.id, g.done]), [[weekly.id, false]]);
  await action("renameChecklistItem", { nodeId: weekly.id, title: "Take two mock interviews" });
  await action("deleteChecklistItem", { nodeId: daily.id });
  state = await action("getState");
  assert.deepEqual(selectGoals(state.checklistItems, "today", calendar), []);
  assert.equal(selectGoals(state.checklistItems, "week", calendar)[0].title, "Take two mock interviews");
});

test("goals roll over at midnight Monday IST without mixing daily and weekly progress", async (t) => {
  const zone = "Asia/Kolkata";
  const before = new Date("2026-12-20T18:29:00Z");
  const after = new Date("2026-12-20T18:30:00Z");
  t.mock.timers.enable({ apis: ["Date"], now: before });
  const origin = "http://127.0.0.1:4173";
  const login = await fetch(origin + "/fixture/auth/v1/signup", {
    method: "POST", body: JSON.stringify({ email: "rollover@example.test", password: "TwigoraFixture123" }),
  });
  assert.equal(login.status, 200);
  const token = (await login.json()).access_token;
  const action = async (name: string, args: object = {}) => {
    const r = await fetch(origin + "/api/actions", {
      method: "POST", body: JSON.stringify({ action: name, args }),
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    });
    const result = await r.json();
    assert.equal(r.status, 200, JSON.stringify(result));
    return result;
  };
  const add = (period: "day" | "week") => action("addChecklistItem", {
    title: period === "day" ? "Read notes" : "Finish revision", period, timeZone: zone,
  });
  const day = await add("day");
  const week = await add("week");
  assert.equal(day.periodDate, "2026-12-20");
  assert.equal(week.periodDate, "2026-12-14");
  await action("toggleChecklistItem", { nodeId: day.id, done: true });
  let goals = (await action("getState")).checklistItems;
  const check = (range: Parameters<typeof selectGoals>[1], date: Date) =>
    selectGoals(goals, range, goalPeriodBounds(date, zone)).map((g) => [g.id, g.done]);
  assert.deepEqual(check("today", before), [[day.id, true]]);
  assert.deepEqual(check("week", before), [[week.id, false]]);

  t.mock.timers.setTime(after.getTime());
  goals = (await action("getState")).checklistItems;
  assert.deepEqual(check("today", after), []);
  assert.deepEqual(check("week", after), []);
  assert.deepEqual(check("lastWeek", after), [[week.id, false]]);
  assert.ok(check("all", after).some(([id, done]) => id === day.id && done));
  const mondayDay = await add("day");
  const mondayWeek = await add("week");
  assert.equal(mondayDay.periodDate, "2026-12-21");
  assert.equal(mondayWeek.periodDate, "2026-12-21");
  goals = (await action("getState")).checklistItems;
  assert.deepEqual(check("today", after), [[mondayDay.id, false]]);
  assert.deepEqual(check("week", after), [[mondayWeek.id, false]]);
});
