// ONE place to change the free-beta daily question number (Jay may move
// 50 -> 20). Landing, policy pages, pricing and the API guard default all
// read this constant. Note: Vercel env AI_DAILY_LIMIT_PER_USER, if set,
// overrides the API default — keep it unset or in sync with this value.
export const FREE_QUESTIONS_PER_DAY = 50;

export const FREE_BETA_LINE = `Free beta — limited daily capacity, up to ${FREE_QUESTIONS_PER_DAY} questions/day per user while capacity lasts, no card`;
