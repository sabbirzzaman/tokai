import type { ToolId } from "../tools";
import type { DayRecord } from "../types";

/** Messages between the connect page and the export worker. */
export type ExportRequest = { file: File; tool: ToolId; timeZone: string };

export type ExportReply =
  | { type: "progress"; read: number; total: number }
  | { type: "done"; records: DayRecord[] }
  | { type: "error"; message: string };
