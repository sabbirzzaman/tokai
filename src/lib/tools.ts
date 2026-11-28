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

export const TOOLS: Record<ToolId, Tool> = {
  "claude-code": {
    id: "claude-code",
    name: "Claude Code",
    initials: "CC",
    group: "code",
    method: "prompt",
    accuracy: "exact",
    status: "ready",
    color: "#3D2BFF",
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
    color: "#A3195B",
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
    color: "#B85F00",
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
    color: "#0E8C7A",
    onColor: "#FFFFFF",
  },
  copilot: {
    id: "copilot",
    name: "GitHub Copilot",
    initials: "GH",
    group: "code",
    method: "prompt",
    accuracy: "partial",
    status: "soon",
    color: "#2E6B45",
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
    color: "#FF4D8D",
    onColor: "#191541",
  },
  claude: {
    id: "claude",
    name: "Claude",
    initials: "CL",
    group: "chat",
    method: "export",
    accuracy: "estimated",
    status: "ready",
    color: "#9C8CFF",
    onColor: "#191541",
  },
  gemini: {
    id: "gemini",
    name: "Gemini",
    initials: "GE",
    group: "chat",
    method: "export",
    accuracy: "estimated",
    status: "soon",
    color: "#FFB21E",
    onColor: "#191541",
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
