import { describe, expect, it } from "vitest";
import { classifyReplyLine, isGreeting, roadmapIntent } from "../src/textUtils";
import { normalizeRoadmapGoal, roadmapLevel, wantsNewRoadmap } from "../api/roadmapIdentity";

describe("roadmapIntent", () => {
  it("plain roadmap request", () =>
    expect(roadmapIntent("hi make a python roadmap")).toEqual({ topic: "Python", forceNew: false }));
  it("advanced is a different roadmap, explicit new forces fresh", () =>
    expect(roadmapIntent("make a new advanced roadmap not the one in roadmap", ["python roadmap"])).toEqual({
      topic: "Advanced Python",
      forceNew: true,
    }));
  it("learn intent", () => expect(roadmapIntent("I want to learn python")?.topic).toBe("Python"));
  it("junk topic gives no intent", () => expect(roadmapIntent("make a nothing roadmap")).toBeNull());
  it("normal chat is not a roadmap", () => expect(roadmapIntent("database kya hota hai")).toBeNull());
});

describe("roadmap identity (server)", () => {
  it("level-aware identity", () => {
    expect(normalizeRoadmapGoal("python advanced")).toBe(normalizeRoadmapGoal("Advanced Python"));
    expect(normalizeRoadmapGoal("Python")).not.toBe(normalizeRoadmapGoal("Advanced Python"));
  });
  it("wantsNewRoadmap + level", () => {
    expect(wantsNewRoadmap("naya roadmap banao")).toBe(true);
    expect(wantsNewRoadmap("python roadmap")).toBe(false);
    expect(roadmapLevel("advanced python")).toBe("advanced");
  });
});

describe("reply rendering helpers", () => {
  it("greeting detection", () => {
    expect(isGreeting("Hi! How can I assist you today?")).toBe(true);
    expect(isGreeting("Binary search halves the search space every step.")).toBe(false);
  });
  it("line classification: no --- walls, headings, bullets, numbered", () => {
    expect(classifyReplyLine("---").kind).toBe("skip");
    expect(classifyReplyLine("## Samjho")).toEqual({ kind: "heading", text: "Samjho" });
    expect(classifyReplyLine("- point").kind).toBe("bullet");
    expect(classifyReplyLine("1. first").kind).toBe("numbered");
  });
});
