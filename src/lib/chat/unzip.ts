import { DecodeUTF8, Unzip, UnzipInflate, UnzipPassThrough } from "fflate";

/**
 * Streams a zip and returns the text of the first entry `match` accepts,
 * inflating only that entry. Exports can be gigabytes of images and audio
 * around one JSON file, so nothing else is decompressed or kept.
 *
 * Returns null when no entry matches.
 */
export async function extractTextEntry(
  chunks: AsyncIterable<Uint8Array>,
  match: (path: string) => boolean,
  onProgress?: (bytesRead: number) => void,
): Promise<string | null> {
  let found = false;
  let done = false;
  const parts: string[] = [];
  let failure: unknown = null;

  const unzip = new Unzip((file) => {
    if (found || !match(file.name)) return;
    found = true;
    const decoder = new DecodeUTF8((text, final) => {
      parts.push(text);
      if (final) done = true;
    });
    file.ondata = (err, data, final) => {
      if (err) {
        failure = err;
        return;
      }
      decoder.push(data, final);
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  unzip.register(UnzipPassThrough);

  let read = 0;
  for await (const chunk of chunks) {
    unzip.push(chunk);
    read += chunk.length;
    onProgress?.(read);
    if (done || failure) break;
  }
  if (!done && !failure) unzip.push(new Uint8Array(0), true);
  // UnzipInflate works synchronously inside push(), so by now the entry is
  // either complete or the file was cut off.
  if (failure) throw failure instanceof Error ? failure : new Error(String(failure));
  if (found && !done) throw new Error("The zip file ends early. Download it again.");
  return found ? parts.join("") : null;
}

/** Async-iterates a ReadableStream (Safari lacks the built-in iterator). */
export async function* streamChunks(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      if (value) yield value;
    }
  } finally {
    reader.releaseLock();
  }
}
