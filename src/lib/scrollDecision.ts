// Where a message scroll area should go when content changes.
//
// - Main chat opens at the bottom (latest reply), like every chat app.
// - A branch / lesson opens at the TOP: generated lesson content used to
//   open scrolled to the bottom, hiding its beginning. While the reader
//   has not scrolled yet, arriving generated content stays pinned to top.
// - After that, normal chat rules: follow new replies only when the reader
//   is already near the bottom, otherwise show the "new reply" pill and
//   never yank the reading position (PR #5 behaviour).

export type ScrollAction = "top" | "bottom-auto" | "bottom-smooth" | "pill" | "none";

export function scrollDecision(input: {
  initial: "top" | "bottom";
  /** First render, or the chat/branch identity just changed. */
  fresh: boolean;
  /** Reader has scrolled this area themselves since it opened. */
  userScrolled: boolean;
  nearBottom: boolean;
  count: number;
}): ScrollAction {
  if (input.fresh) return input.initial === "top" ? "top" : "bottom-auto";
  if (input.initial === "top" && !input.userScrolled) return "top";
  if (input.nearBottom) return "bottom-smooth";
  return input.count > 0 ? "pill" : "none";
}
