// Pure roadmap identity helpers — level-aware, so "Python" and
// "Advanced Python" are DIFFERENT roadmaps, while "python advanced" and
// "Advanced Python" are the same identity (suggestion, not a hard block).

const LEVELS = ["advanced", "beginner", "intermediate", "expert", "exam", "crash"] as const;

export function normalizeRoadmapGoal(goal: string): string {
  let t = ` ${goal.toLowerCase().trim()} `;
  t = t.replace(/\bbasic\s+(?:to|se)\s+advance[ds]?\b/g, "basictoadvanced");
  t = t
    .replace(/[.!?,]+/g, " ")
    // Multi-word phrases first, before single-word stripping breaks them.
    .replace(
      /\b(not the one in roadmap|not the one|not that one|purana wala nahi|wahi wala nahi|want to learn|i want to|seekhna hai|sikhna hai|padhna hai|road\s*map|study plan|learning plan)\b/g,
      " ",
    )
    .replace(/\b(please|pls|bhai|hi|hello|hey|namaste)\b/g, " ")
    .replace(/\b(make|create|give|build|banao|bana|do|de|chahiye|want|wanna|need)\b/g, " ")
    .replace(/\b(a|an|the|ek|mera|meri|mere|mujhe|muje|i|me|my|to|not|one|that|this|in|wala|wali|nahi)\b/g, " ")
    .replace(/\b(new|another|different|alag|naya|nayi|dusra|doosra|second)\b/g, " ")
    .replace(/\b(roadmap|plan)\b/g, " ")
    .replace(/\b(learn|seekhna|sikhna|padhna|hai|ho|karna|karo|for|of|on|ka|ki|ke|ko|jaldi|quickly)\b/g, " ")
    .replace(/\badvance\b/g, "advanced")
    .replace(/\s+/g, " ")
    .trim();
  const words = t.split(" ").filter(Boolean);
  const levelIdx = words.findIndex((w) => (LEVELS as readonly string[]).includes(w));
  if (levelIdx > 0) {
    const [level] = words.splice(levelIdx, 1);
    if (level) words.unshift(level);
  }
  return words.join(" ");
}

/** Explicit "new / different / not that one" wording forces a fresh roadmap. */
export function wantsNewRoadmap(goal: string): boolean {
  return /\b(new|another|different|alag|naya|nayi|dusra|doosra|second|not the|not that|purana nahi|wahi nahi)\b/i.test(
    goal,
  );
}

export function roadmapLevel(goal: string): string | null {
  if (/\bbasic\s+(?:to|se)\s+advance[ds]?\b/i.test(goal)) return null; // range, not a level
  const m = goal.toLowerCase().match(/\b(advanced|advance|beginner|intermediate|expert|exam|crash)\b/);
  if (!m?.[1]) return null;
  return m[1] === "advance" ? "advanced" : m[1];
}
