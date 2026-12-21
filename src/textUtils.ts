// Pure text/intent helpers — no React, no server imports, so they can be
// unit-tested directly with thousands of parameterized cases.

export type RoadmapIntent = { topic: string; forceNew: boolean };

const LEVELS = ["advanced", "beginner", "intermediate", "expert", "exam", "crash"] as const;

function titleCaseTopic(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((w) => {
      if (/^[A-Z0-9]{2,}$/.test(w)) return w; // keep acronyms like SQL, DSA
      if (/^\d+$/.test(w)) return w;
      if (w === "basictoadvanced") return "Basic to Advanced";
      if (/^[a-z]{2,4}$/.test(w) && ["hld", "lld", "dsa", "sql", "css", "html", "api"].includes(w))
        return w.toUpperCase();
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(" ");
}

function cleanTopic(raw: string): string {
  let t = ` ${raw.toLowerCase().trim()} `;
  t = t.replace(/\bbasic\s+(?:to|se)\s+advance[ds]?\b/g, "basictoadvanced");
  t = t
    .replace(/[.!?,]+/g, " ")
    // Multi-word phrases first, before single-word stripping breaks them.
    .replace(
      /\b(not the one in roadmap|not the one|not that one|purana wala nahi|wahi wala nahi|want to learn|i want to|seekhna hai|sikhna hai|padhna hai|road\s*map|study plan|learning plan)\b/g,
      " ",
    )
    .replace(/\b(please|pls|bhai|hi|hello|hey|namaste|nothing|kuch|none)\b/g, " ")
    .replace(/\b(make|create|give|build|banao|bana|do|de|chahiye|want|wanna|need)\b/g, " ")
    .replace(/\b(a|an|the|ek|mera|meri|mere|mujhe|muje|i|me|my|to|not|one|that|this|in|wala|wali|nahi)\b/g, " ")
    .replace(/\b(new|another|different|alag|naya|nayi|dusra|doosra|second)\b/g, " ")
    .replace(/\b(roadmap|plan)\b/g, " ")
    .replace(/\b(learn|seekhna|sikhna|padhna|hai|ho|karna|karo|for|of|on|ka|ki|ke|ko|jaldi|quickly)\b/g, " ")
    .replace(/\badvance\b/g, "advanced")
    .replace(/\s+/g, " ")
    .trim();
  // Move a trailing level to the front: "python advanced" -> "advanced python".
  const words = t.split(" ").filter(Boolean);
  const levelIdx = words.findIndex((w) => (LEVELS as readonly string[]).includes(w));
  if (levelIdx > 0) {
    const [level] = words.splice(levelIdx, 1);
    if (level) words.unshift(level);
    t = words.join(" ");
  }
  return titleCaseTopic(t);
}

function baseTopicFromContext(context: string[]): string | null {
  for (let i = context.length - 1; i >= 0; i--) {
    const intent = roadmapIntent(context[i] ?? "", []);
    if (intent) {
      // Strip level prefix to get the base subject ("Advanced Python" -> "Python").
      const words = intent.topic.split(" ");
      const first = (words[0] ?? "").toLowerCase();
      return (LEVELS as readonly string[]).includes(first) && words.length > 1
        ? words.slice(1).join(" ")
        : intent.topic;
    }
  }
  return null;
}

/**
 * Detect a roadmap/learn request in a user message.
 * - "hi make a python roadmap" -> { topic: "Python", forceNew: false }
 * - "make a new advanced roadmap not the one in roadmap" (context: Python)
 *   -> { topic: "Advanced Python", forceNew: true }
 * - "I want to learn python" -> { topic: "Python", forceNew: false }
 * forceNew is true only when the user explicitly asks for a new/different
 * one — duplicate handling is otherwise a suggestion, never a silent reroute.
 */
export function roadmapIntent(text: string, context: string[] = []): RoadmapIntent | null {
  const lower = ` ${text.toLowerCase().trim()} `;
  const hasRoadmapWord = /\b(road\s*map|study plan|learning plan)\b/.test(lower);
  const hasLearnWord = /\b(learn|seekhna|sikhna|padhna hai|start learning)\b/.test(lower);
  if (!hasRoadmapWord && !hasLearnWord) return null;

  const forceNew =
    /\b(new|another|different|alag|naya|nayi|dusra|doosra|second|not the|not that|purana nahi|wahi nahi)\b/.test(lower);
  const isRange = /\bbasic\s+(?:to|se)\s+advance[ds]?\b/.test(lower);
  const levelMatch = isRange ? null : lower.match(/\b(advanced|advance|beginner|intermediate|expert|exam|crash)\b/);
  const level = levelMatch?.[1] === "advance" ? "advanced" : levelMatch?.[1];

  let topic = cleanTopic(text);
  // Topic is only a level ("advanced") or empty -> borrow subject from context.
  const topicWords = topic.toLowerCase().split(" ").filter(Boolean);
  const onlyLevel = topicWords.length === 1 && (LEVELS as readonly string[]).includes(topicWords[0] ?? "");
  if (!topic || onlyLevel) {
    const base = baseTopicFromContext(context);
    if (!base) return null;
    topic = level ? titleCaseTopic(`${level} ${base}`) : base;
  } else if (level && !topic.toLowerCase().startsWith(level)) {
    topic = titleCaseTopic(`${level} ${topic}`);
  }
  if (topic.length < 2 || topic.length > 70) return null;
  return { topic, forceNew };
}

/** Greeting-only assistant replies get no Sub-chat/Copy action row. */
export function isGreeting(text: string): boolean {
  const t = text
    .replace(/\[\[[^\]]+\]\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (t.length > 140) return false;
  return /^(hi|hello|hey|namaste|hii+|helo)\b[!,. ]*((how can i (assist|help)( you)?( today)?|what would you like to (discuss|learn|talk about)( or learn)?( today)?|how are you( doing)?|main (aapki|tumhari) (kya )?(madad|help) kar sakta hoon|kya haal hai|aaj kya (seekhna|padhna) hai)[?.!]?)?\s*(feel free to ask[^.]*\.?)?$/i.test(
    t,
  );
}

export type ReplyLine =
  | { kind: "skip" }
  | { kind: "heading"; text: string }
  | { kind: "bullet"; text: string }
  | { kind: "numbered"; num: string; text: string }
  | { kind: "paragraph"; text: string };

/** Classify one reply line for clean rendering: no --- walls, no emoji-number headings. */
export function classifyReplyLine(raw: string): ReplyLine {
  const t = raw.trim();
  if (!t) return { kind: "skip" };
  if (/^[-*_]{3,}$/.test(t)) return { kind: "skip" }; // --- separator wall
  const mdHeading = t.match(/^#{1,6}\s*(.+)$/);
  if (mdHeading?.[1]) return { kind: "heading", text: stripHeadingDecor(mdHeading[1]) };
  // Emoji-number heading: "1️⃣ Deep Dive ..." / "2. **Performance** ..." style walls
  const emojiNum = t.match(/^(?:\d️⃣|[0-9]\uFE0F?\u20E3|[\u{1F300}-\u{1FAFF}])\s*(.+)$/u);
  if (emojiNum?.[1] && t.length <= 90) return { kind: "heading", text: stripHeadingDecor(emojiNum[1]) };
  // Bold-only line is a heading: "**Samjho**"
  const boldOnly = t.match(/^\*\*(.+)\*\*:?$/);
  if (boldOnly?.[1] && boldOnly[1].length <= 80) return { kind: "heading", text: boldOnly[1].trim() };
  const bullet = t.match(/^[-•*]\s+(.+)$/);
  if (bullet?.[1]) return { kind: "bullet", text: bullet[1] };
  const numbered = t.match(/^(\d+)[.)]\s+(.+)$/);
  if (numbered?.[1] && numbered[2]) {
    const boldRest = numbered[2].match(/^\*\*(.+)\*\*:?$/);
    if (boldRest?.[1] && boldRest[1].length <= 80) {
      return { kind: "heading", text: `${numbered[1]}. ${boldRest[1].trim()}` };
    }
    return { kind: "numbered", num: numbered[1], text: numbered[2] };
  }
  return { kind: "paragraph", text: t };
}

function stripHeadingDecor(s: string): string {
  return s
    .replace(/^\*\*(.+)\*\*$/, "$1")
    .replace(/^(?:\d️⃣|[0-9]\uFE0F?\u20E3)\s*/u, "")
    .trim();
}
