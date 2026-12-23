import { describe, expect, it } from "vitest";
import { hasMath, renderMathHtml, splitMath } from "../src/lib/latex";

describe("splitMath", () => {
  it("inline chemistry $H_2O$ becomes a math segment", () => {
    expect(splitMath("Water is $H_2O$ here")).toEqual([
      { type: "text", value: "Water is " },
      { type: "math", value: "H_2O", display: false },
      { type: "text", value: " here" },
    ]);
  });

  it("display $$...$$ and \\[...\\] are display math", () => {
    expect(splitMath("$$E = mc^2$$")).toEqual([{ type: "math", value: "E = mc^2", display: true }]);
    expect(splitMath("\\[\\frac{a}{b}\\]")).toEqual([{ type: "math", value: "\\frac{a}{b}", display: true }]);
  });

  it("\\(...\\) is inline math", () => {
    expect(splitMath("area \\(\\pi r^2\\) units")).toContainEqual({
      type: "math",
      value: "\\pi r^2",
      display: false,
    });
  });

  it("prices are not math", () => {
    expect(hasMath("It costs $5 and later $10 total")).toBe(false);
    expect(splitMath("It costs $5 and later $10 total")).toEqual([
      { type: "text", value: "It costs $5 and later $10 total" },
    ]);
  });

  it("plain text without dollars stays one segment", () => {
    expect(splitMath("Photosynthesis needs sunlight")).toEqual([
      { type: "text", value: "Photosynthesis needs sunlight" },
    ]);
  });
});

describe("renderMathHtml", () => {
  it("typesets subscripts with KaTeX, no raw $ left", () => {
    const html = renderMathHtml("H_2O + CO_2", false);
    expect(html).toContain("katex");
    expect(html).not.toContain("$");
  });

  it("typesets fractions in display mode", () => {
    const html = renderMathHtml("\\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}", true);
    expect(html).toContain("katex-display");
  });

  it("broken TeX does not throw", () => {
    expect(() => renderMathHtml("\\frac{1}", false)).not.toThrow();
  });
});
