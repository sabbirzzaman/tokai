/**
 * Dates when the site changes for the end of the year. Add a season here, with
 * its date range, rather than checking dates in components.
 */

/** Year recap: Nov 20 to Jan 15. In January it's about last year. */
export function recapSeason(today: Date): { year: number; offset: number } | null {
  const m = today.getMonth();
  const d = today.getDate();
  if ((m === 10 && d >= 20) || m === 11) return { year: today.getFullYear(), offset: 0 };
  if (m === 0 && d <= 15) return { year: today.getFullYear() - 1, offset: -1 };
  return null;
}

/** The year the countdown page at /2026 is about. */
export const COUNTDOWN_YEAR = 2026;
export const COUNTDOWN_PATH = "/2026";

/** New Year countdown: Dec 1 to Jan 15, for the year that has a countdown page. */
export function countdownSeason(today: Date): { complete: boolean } | null {
  const recap = recapSeason(today);
  if (recap?.year !== COUNTDOWN_YEAR || today.getMonth() === 10) return null;
  return { complete: recap.offset === -1 };
}

/** The countdown lasts 12 seconds, so starting here lands it on midnight. */
export function midnightStart(): number {
  return new Date(COUNTDOWN_YEAR + 1, 0, 1).getTime() - 12_000;
}
