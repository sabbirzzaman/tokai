/**
 * What `tokai login` asks for, in the part of the link after #. It waits in
 * sessionStorage, because logging in goes through GitHub and back.
 */
export type LinkRequest = { hash: string; machine: string; name: string };

const KEY = "tokai.v1.link";
const HEX = /^[0-9a-f]{64}$/;

export function parseLinkRequest(fragment: string): LinkRequest | null {
  const params = new URLSearchParams(fragment);
  const [hash, machine] = [params.get("k") ?? "", params.get("m") ?? ""];
  if (!HEX.test(hash) || !HEX.test(machine)) return null;
  const name = (params.get("n") ?? "").replace(/\p{Cc}/gu, "").trim();
  return { hash, machine, name: name.slice(0, 64) || "My computer" };
}

/** The same code the terminal shows. */
export const linkCode = ({ hash }: LinkRequest) =>
  `${hash.slice(0, 4)}-${hash.slice(4, 8)}`.toUpperCase();

/** Takes a request out of the address bar, or else the one that's waiting. */
export function readLinkRequest(): LinkRequest | null {
  const fragment = window.location.hash.slice(1);
  if (fragment) {
    window.history.replaceState(null, "", window.location.pathname);
    if (parseLinkRequest(fragment)) sessionStorage.setItem(KEY, fragment);
  }
  return parseLinkRequest(sessionStorage.getItem(KEY) ?? "");
}

export const linkRequestWaiting = () => sessionStorage.getItem(KEY) !== null;
export const clearLinkRequest = () => sessionStorage.removeItem(KEY);
