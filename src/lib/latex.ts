import katex from "katex";

// LaTeX in AI answers: science replies arrive with $...$, $$...$$, \(...\) or
// \[...\] and used to show as raw code. Split math out of plain text so the
// renderer can typeset it with KaTeX while everything else stays text.

export type MathSegment = { type: "text"; value: string } | { type: "math"; value: string; display: boolean };

// Inline $...$ is only math when it looks like math, so prices such as
// "costs $5 and $10" stay plain text.
function looksLikeMath(inner: string): boolean {
  const t = inner.trim();
  if (!t || t.length > 400) return false;
  if (/[\\^_{}=<>]/.test(t)) return true;
  if (/^[A-Za-z]$/.test(t)) return true; // single variable: $x$
  if (/^[A-Za-z0-9]+(?:\s*[+\-*/]\s*[A-Za-z0-9]+)+$/.test(t)) return true; // $a + b$
  return false;
}

const MATH_RE = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|(?<!\\)\$([^$\n]+?)(?<!\\)\$/g;

export function splitMath(text: string): MathSegment[] {
  const segments: MathSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(MATH_RE)) {
    const [whole, displayDollar, displayBracket, inlineParen, inlineDollar] = m;
    const index = m.index ?? 0;
    const display = displayDollar !== undefined || displayBracket !== undefined;
    const inner = (displayDollar ?? displayBracket ?? inlineParen ?? inlineDollar ?? "").trim();
    // Bracket/paren forms are unambiguous math; bare $...$ must look like math
    // and hug its delimiters (no space just inside either $).
    if (inlineDollar !== undefined) {
      const raw = inlineDollar;
      if (raw !== raw.trim() || !looksLikeMath(inner)) continue;
    }
    if (!inner) continue;
    if (index > last) segments.push({ type: "text", value: text.slice(last, index) });
    segments.push({ type: "math", value: inner, display });
    last = index + whole.length;
  }
  if (last < text.length) segments.push({ type: "text", value: text.slice(last) });
  return segments.length ? segments : [{ type: "text", value: text }];
}

export function hasMath(text: string): boolean {
  return splitMath(text).some((s) => s.type === "math");
}

// KaTeX HTML for one formula. throwOnError:false keeps a broken formula
// readable instead of crashing the reply; trust:false blocks \href etc.
export function renderMathHtml(tex: string, display: boolean): string {
  return katex.renderToString(tex, {
    displayMode: display,
    throwOnError: false,
    trust: false,
    strict: false,
  });
}
