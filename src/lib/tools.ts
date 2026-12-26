export const TOOL_IDS = [
  "claude-code",
  "codex",
  "gemini-cli",
  "cursor",
  "copilot",
  "chatgpt",
  "claude",
  "gemini",
] as const;

export type ToolId = (typeof TOOL_IDS)[number];

export type Tool = {
  id: ToolId;
  name: string;
  /** Initials shown instead of a logo (no trademarks). */
  initials: string;
  group: "chat" | "code";
  method: "export" | "prompt";
  accuracy: "exact" | "estimated" | "partial";
  /** "ready" can be connected today; "soon" waits on a verified log format. */
  status: "ready" | "soon";
  color: string;
  /** Text color that passes contrast on top of `color`. */
  onColor: string;
};

/**
 * The colors are checked as a set against the dark panels: neighbors in this
 * order can be told apart with any kind of color vision. Stacked charts keep
 * this order. Check the whole set again before changing one.
 */
export const TOOLS: Record<ToolId, Tool> = {
  "claude-code": {
    id: "claude-code",
    name: "Claude Code",
    initials: "CC",
    group: "code",
    method: "prompt",
    accuracy: "exact",
    status: "ready",
    color: "#324DFE",
    onColor: "#FFFFFF",
  },
  codex: {
    id: "codex",
    name: "Codex CLI",
    initials: "CX",
    group: "code",
    method: "prompt",
    accuracy: "exact",
    status: "soon",
    color: "#B005AD",
    onColor: "#FFFFFF",
  },
  "gemini-cli": {
    id: "gemini-cli",
    name: "Gemini CLI",
    initials: "GC",
    group: "code",
    method: "prompt",
    accuracy: "exact",
    status: "soon",
    color: "#AF4803",
    onColor: "#FFFFFF",
  },
  cursor: {
    id: "cursor",
    name: "Cursor",
    initials: "CU",
    group: "code",
    method: "prompt",
    accuracy: "exact",
    status: "soon",
    color: "#0DAEAB",
    onColor: "#07070F",
  },
  copilot: {
    id: "copilot",
    name: "GitHub Copilot",
    initials: "GH",
    group: "code",
    method: "prompt",
    accuracy: "partial",
    status: "soon",
    color: "#05773B",
    onColor: "#FFFFFF",
  },
  chatgpt: {
    id: "chatgpt",
    name: "ChatGPT",
    initials: "GP",
    group: "chat",
    method: "export",
    accuracy: "estimated",
    status: "ready",
    color: "#F10E73",
    onColor: "#07070F",
  },
  claude: {
    id: "claude",
    name: "Claude",
    initials: "CL",
    group: "chat",
    method: "export",
    accuracy: "estimated",
    status: "ready",
    color: "#A37AFF",
    onColor: "#07070F",
  },
  gemini: {
    id: "gemini",
    name: "Gemini",
    initials: "GE",
    group: "chat",
    method: "export",
    accuracy: "estimated",
    status: "soon",
    color: "#C78B09",
    onColor: "#07070F",
  },
};

export const CHAT_TOOLS = TOOL_IDS.filter((id) => TOOLS[id].group === "chat").map(
  (id) => TOOLS[id],
);
export const CODE_TOOLS = TOOL_IDS.filter((id) => TOOLS[id].group === "code").map(
  (id) => TOOLS[id],
);

export const ACCURACY_LABEL: Record<Tool["accuracy"], string> = {
  exact: "Exact",
  estimated: "Estimated",
  partial: "Partial",
};

export function isToolId(value: unknown): value is ToolId {
  return typeof value === "string" && (TOOL_IDS as readonly string[]).includes(value);
}

/** How to get each export file. Shown as a numbered sequence. */
export const EXPORT_STEPS: Partial<Record<ToolId, { steps: string[]; file: string }>> = {
  chatgpt: {
    steps: [
      "In ChatGPT, open Settings, then Data controls.",
      "Choose Export data and confirm.",
      "OpenAI emails you a download link. It expires after 24 hours.",
      "Download the zip and drop it here. No need to unzip it.",
    ],
    file: "conversations.json",
  },
  claude: {
    steps: [
      "On claude.ai, open Settings, then Privacy.",
      "Choose Export data.",
      "Anthropic emails you a download link.",
      "Download the zip and drop it here. No need to unzip it.",
    ],
    file: "conversations.json",
  },
  gemini: {
    steps: [
      "Open Google Takeout and deselect everything.",
      "Select My Activity, then only Gemini Apps.",
      "Create the export and download it when it's ready.",
      "Drop the zip here.",
    ],
    file: "MyActivity.json",
  },
};
