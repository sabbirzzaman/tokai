/**
 * Local calendar day and hour for a moment, in a given IANA time zone.
 * Shared by the CLI and the browser readers so both split days the same way.
 */
export function localDayHour(timeZone: string) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  });
  return (ms: number): { d: string; h: number } | null => {
    if (!Number.isFinite(ms)) return null;
    const parts: Record<string, string> = {};
    for (const p of fmt.formatToParts(ms)) parts[p.type] = p.value;
    return { d: `${parts.year}-${parts.month}-${parts.day}`, h: Number(parts.hour) % 24 };
  };
}
