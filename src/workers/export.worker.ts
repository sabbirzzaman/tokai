import { aggregateChat } from "../lib/chat/aggregate";
import type { ExportReply, ExportRequest } from "../lib/chat/protocol";
import { CHAT_READERS } from "../lib/chat/readers";
import { extractTextEntry, streamChunks } from "../lib/chat/unzip";
import { TOOLS } from "../lib/tools";

/**
 * Reads a chat export off the main thread, so a multi-gigabyte zip doesn't
 * freeze the page. Everything happens on this device: the file goes in, daily
 * totals come out, and the text is dropped as soon as it's measured.
 */

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<ExportRequest>) => void) | null;
  postMessage: (reply: ExportReply) => void;
};

ctx.onmessage = async (e) => {
  const { file, tool, timeZone } = e.data;
  const name = TOOLS[tool].name;
  const reader = CHAT_READERS[tool];
  const fail = (message: string) => ctx.postMessage({ type: "error", message });
  if (!reader) return fail(`The ${name} reader isn't switched on yet.`);

  try {
    let lastPct = -1;
    const progress = (read: number) => {
      const pct = Math.floor((read / Math.max(1, file.size)) * 100);
      if (pct !== lastPct) {
        lastPct = pct;
        ctx.postMessage({ type: "progress", read, total: file.size });
      }
    };

    const text = file.name.toLowerCase().endsWith(".json")
      ? await file.text()
      : await extractTextEntry(streamChunks(file.stream()), reader.entry, progress);
    if (text === null) {
      return fail(
        `This zip doesn't contain ${name}'s conversations file. Check it's the ${name} export.`,
      );
    }

    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      return fail("The conversations file is damaged or cut off. Download the export again.");
    }

    const records = aggregateChat(reader.read(json), { tool, timeZone });
    if (!records.length) return fail("Tally didn't find any conversations in this export.");
    ctx.postMessage({ type: "done", records });
  } catch (err) {
    fail(err instanceof Error ? err.message : "Something went wrong reading the file.");
  }
};
