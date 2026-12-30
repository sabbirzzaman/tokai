/**
 * Demo mode, for recordings: the sample year in place of the person's stats on
 * every page. `#demo` at the end of an address turns it on with a small label,
 * `#demo-clean` without one, and `#demo-off` ends it.
 *
 * It lives in this tab only and never reads or writes saved stats, so closing
 * the tab ends it too.
 */
export type Demo = "labelled" | "clean";

const DEMO_KEY = "tokai.v1.demo";
/** The plan picked during a demo, so the person's own choice stays as it was. */
const DEMO_PLAN_KEY = "tokai.v1.demo-plan";

export const isDemoHash = (hash: string) => /^#demo(-clean|-off)?$/.test(hash);

function clear() {
  sessionStorage.removeItem(DEMO_KEY);
  sessionStorage.removeItem(DEMO_PLAN_KEY);
}

/** The address wins, and is remembered for the pages opened from there. */
export function getDemo(): Demo | null {
  const { hash } = window.location;
  if (hash === "#demo-off") clear();
  else if (isDemoHash(hash)) {
    sessionStorage.setItem(DEMO_KEY, hash === "#demo" ? "labelled" : "clean");
  }
  const saved = sessionStorage.getItem(DEMO_KEY);
  return saved === "labelled" || saved === "clean" ? saved : null;
}

export function endDemo() {
  clear();
  const { hash, pathname, search } = window.location;
  // Left in the address, it would turn the demo on again.
  if (isDemoHash(hash)) window.history.replaceState(null, "", pathname + search);
}

export const getDemoPlan = () => sessionStorage.getItem(DEMO_PLAN_KEY);

export function setDemoPlan(plan: string | null) {
  if (plan === null) sessionStorage.removeItem(DEMO_PLAN_KEY);
  else sessionStorage.setItem(DEMO_PLAN_KEY, plan);
}
