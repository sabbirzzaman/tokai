/**
 * One made-up day in the exact format the command writes, shown on the landing
 * page so people can see everything that leaves their logs. A test keeps it valid.
 */
export const SAMPLE_DAY = {
  d: "2026-12-14",
  prompts: 42,
  sessions: 6,
  in: 38120,
  out: 251400,
  cw: 1904000,
  cr: 43870000,
  models: {
    "claude-opus-5-5": { n: 318, in: 38120, out: 251400, cw5: 0, cw1: 1904000, cr: 43870000 },
  },
  projects: { "my-app": 30, blog: 12 },
  h: [0, 0, 0, 0, 0, 0, 0, 0, 0, 4, 7, 6, 0, 3, 8, 5, 0, 0, 0, 0, 0, 6, 3, 0],
};
