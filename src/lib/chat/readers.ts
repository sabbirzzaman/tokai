import type { ToolId } from "../tools";
import type { ChatMessage } from "./aggregate";

/**
 * A reader for one chat app's export. Pure: parsed JSON in, messages out.
 *
 * Rules (CLAUDE.md §3 and §11):
 * - Write a reader only after checking the format against a real export, and
 *   record what was checked, and when, in `verified` and a header comment.
 * - Never keep message text: measure its length and move on.
 * - Ship each reader with tests on a small anonymized fixture.
 */
export type ChatReader = {
  /** Picks the file inside the export zip that holds the conversations. */
  entry: (path: string) => boolean;
  /** Turns that file's parsed JSON into messages. Throw with a plain message if it isn't one. */
  read: (json: unknown) => Iterable<ChatMessage>;
  /** "YYYY-MM-DD: what was checked", shown nowhere, kept for maintainers. */
  verified: string;
};

/**
 * Registered readers. A chat app is offered for connecting only once its
 * reader is here (see `isAvailable`).
 *
 * ChatGPT and Claude: waiting on a real export to verify against.
 */
export const CHAT_READERS: Partial<Record<ToolId, ChatReader>> = {};
