import { useSyncExternalStore } from "react";
import type { Period } from "./dates";
import type { Demo } from "./demo";
import { COUNTDOWN_YEAR } from "./season";

/**
 * The AI personality on screen. It depends on the period, so the stats page
 * says which one it's showing and the cursor's name tag repeats that.
 */

/** Undefined while no stats are on screen, null when the period has none. */
type Shown = string | null | undefined;

let shown: Shown;
const listeners = new Set<() => void>();

export function showPersonality(name: Shown) {
  if (shown === name) return;
  shown = name;
  listeners.forEach((l) => l());
}

function subscribe(change: () => void) {
  listeners.add(change);
  return () => {
    listeners.delete(change);
  };
}

export const useShownPersonality = () =>
  useSyncExternalStore<Shown>(
    subscribe,
    () => shown,
    () => undefined,
  );

/** What the stats page opens on: this month, or the demo's whole year. */
export const firstView = (demo: Demo | null): { period: Period; offset: number } =>
  demo
    ? { period: "year", offset: COUNTDOWN_YEAR - new Date().getFullYear() }
    : { period: "month", offset: 0 };
