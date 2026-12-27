/**
 * The only address the visitor count may see: the site and the page. What comes
 * after "#" can hold someone's stats (/import and shared /2026 links), and what
 * comes after "?" can hold a login code, so both are cut off.
 */
export function visitUrl(address: string): string {
  const { origin, pathname } = new URL(address);
  return origin + pathname;
}
