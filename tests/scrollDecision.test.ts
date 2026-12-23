import { describe, expect, it } from "vitest";
import { scrollDecision } from "../src/lib/scrollDecision";

const base = { fresh: false, userScrolled: false, nearBottom: false, count: 3 };

describe("scrollDecision", () => {
  it("main chat opens at the bottom", () => {
    expect(scrollDecision({ ...base, initial: "bottom", fresh: true })).toBe("bottom-auto");
  });

  it("lesson/branch opens at the top", () => {
    expect(scrollDecision({ ...base, initial: "top", fresh: true })).toBe("top");
  });

  it("generated lesson arriving stays at top until the reader scrolls", () => {
    // Content was short (nearBottom true) then the lesson lands: still top.
    expect(scrollDecision({ ...base, initial: "top", nearBottom: true })).toBe("top");
  });

  it("after reader scrolls to bottom, new replies are followed", () => {
    expect(scrollDecision({ ...base, initial: "top", userScrolled: true, nearBottom: true })).toBe("bottom-smooth");
    expect(scrollDecision({ ...base, initial: "bottom", userScrolled: true, nearBottom: true })).toBe("bottom-smooth");
  });

  it("reading older content is never yanked: pill instead", () => {
    expect(scrollDecision({ ...base, initial: "bottom", userScrolled: true })).toBe("pill");
    expect(scrollDecision({ ...base, initial: "top", userScrolled: true })).toBe("pill");
  });

  it("no pill when there is nothing to jump to", () => {
    expect(scrollDecision({ ...base, initial: "bottom", userScrolled: true, count: 0 })).toBe("none");
  });
});
