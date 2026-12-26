import { CHAT_READERS } from "./chat/readers";
import type { Tool } from "./tools";

/**
 * Whether a tool can be connected today. Chat apps need a verified export
 * reader; coding agents need a verified log format (their `status`).
 */
export function isAvailable(tool: Tool): boolean {
  return tool.method === "export" ? Boolean(CHAT_READERS[tool.id]) : tool.status === "ready";
}
