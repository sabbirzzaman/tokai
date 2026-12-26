import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { accountFrom, withoutGitHubToken } from "./account-session";

const session = (user: unknown) => JSON.stringify({ access_token: "x", user });
const user = {
  id: "1",
  email: "someone@example.com",
  created_at: "2026-12-27T00:00:00Z",
  user_metadata: {
    full_name: "Some One",
    user_name: "someone",
    avatar_url: "https://avatars.githubusercontent.com/u/1",
  },
};

describe("accountFrom", () => {
  it("reads the GitHub profile", () => {
    assert.deepEqual(accountFrom(session(user)), {
      id: "1",
      name: "Some One",
      username: "someone",
      email: "someone@example.com",
      picture: "https://avatars.githubusercontent.com/u/1",
      since: "2026-12-27T00:00:00Z",
    });
  });

  it("falls back to the username, and drops a picture that isn't a web address", () => {
    const account = accountFrom(
      session({ ...user, user_metadata: { user_name: "someone", avatar_url: "javascript:x" } }),
    );
    assert.deepEqual([account?.name, account?.picture], ["someone", null]);
  });

  it("treats anything else as logged out", () => {
    for (const saved of [null, "", "{", "null", "{}", session(null), session({})]) {
      assert.equal(accountFrom(saved), null, String(saved));
    }
  });
});

describe("withoutGitHubToken", () => {
  it("takes out GitHub's tokens and nothing else", () => {
    const saved = JSON.stringify({ access_token: "a", provider_token: "b", user });
    assert.equal(withoutGitHubToken(saved), JSON.stringify({ access_token: "a", user }));
  });

  it("leaves other values as they are", () => {
    for (const value of ["plain", '"quoted"', "null", '{"access_token":"a"}']) {
      assert.equal(withoutGitHubToken(value), value);
    }
  });
});
