/** What the site knows about the person logged in. All of it comes from GitHub. */
export type Account = {
  id: string;
  name: string;
  username: string;
  email: string;
  /** Profile picture, or null. */
  picture: string | null;
  /** When the account was made, as an ISO time. */
  since: string;
};

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Reads the account out of the session the login library saved. */
export function accountFrom(saved: string | null): Account | null {
  if (!saved) return null;
  let user: Record<string, unknown> | undefined;
  try {
    user = JSON.parse(saved)?.user;
  } catch {
    return null;
  }
  const id = text(user?.id);
  if (!user || !id) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const username = text(meta.user_name) || text(meta.preferred_username);
  const picture = text(meta.avatar_url);
  return {
    id,
    username,
    name: text(meta.full_name) || text(meta.name) || username || "Your account",
    email: text(user.email),
    picture: picture.startsWith("https://") ? picture : null,
    since: text(user.created_at),
  };
}

/**
 * GitHub's access token comes along with a login. TokAi never uses it, so it's
 * taken out of the session before that is saved.
 */
export function withoutGitHubToken(saved: string): string {
  let session: unknown;
  try {
    session = JSON.parse(saved);
  } catch {
    return saved; // Not a session: the library also stores plain strings.
  }
  if (typeof session !== "object" || session === null || !("provider_token" in session)) {
    return saved;
  }
  return JSON.stringify({
    ...session,
    provider_token: undefined,
    provider_refresh_token: undefined,
  });
}
