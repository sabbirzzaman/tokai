"use client";

import { Check, Copy, Download, LoaderCircle, Share2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { renderSVG } from "uqr";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { END } from "@/lib/countdown/draw";
import { renderStill, renderVideo, videoType, type Size } from "@/lib/countdown/render";
import { encodeShow, type Show } from "@/lib/countdown/show";
import { formatInt } from "@/lib/format";
import { COUNTDOWN_PATH } from "@/lib/season";
import { cn } from "@/lib/utils";
import { Player } from "./player";

type Format = Size | "video";

const FORMATS: { value: Format; label: string }[] = [
  { value: "story", label: "Story" },
  { value: "post", label: "Post" },
  { value: "video", label: "Video" },
];

function save(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function ShareYear({
  show,
  open,
  onOpenChange,
}: {
  show: Show;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [format, setFormat] = useState<Format>("story");
  const [money, setMoney] = useState(false);
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // Recording takes a while, so the finished video waits here for a fresh tap:
  // browsers only open the share menu right after one.
  const [video, setVideo] = useState<{ show: Show; file: File } | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const shared = useMemo<Show>(
    () => (money ? show : { ...show, dollars: null, dollarDays: null }),
    [show, money],
  );
  const link = `${window.location.origin}${COUNTDOWN_PATH}#${encodeShow(shared)}`;
  const qr = useMemo(() => renderSVG(link, { ecc: "L", border: 2 }), [link]);
  const ready = video?.show === shared ? video.file : null;
  const canVideo = videoType() !== null;

  async function record() {
    abort.current = new AbortController();
    setBusy(true);
    setSeconds(0);
    setError(null);
    try {
      const file = await renderVideo(shared, setSeconds, abort.current.signal);
      setVideo({ show: shared, file });
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        setError(
          (e as Error).message === "hidden"
            ? "Recording stopped because this tab was hidden. Keep it in view and try again."
            : "The video didn't record here. The story image works everywhere.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function deliver(how: "save" | "share") {
    setError(null);
    try {
      const file =
        format === "video" && ready
          ? ready
          : await renderStill(shared, format === "post" ? "post" : "story");
      if (how === "share" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else save(file);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError("That didn't work. Try saving it instead.");
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Your browser blocked copying. Scan the code instead.");
    }
  }

  const total = END + 1;
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) abort.current?.abort();
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto rounded-[28px] bg-sheet p-0 sm:max-w-3xl">
        <div className="grid sm:grid-cols-[1fr_1.15fr]">
          <div className="flex items-center justify-center bg-paper p-6 sm:rounded-l-[28px]">
            <div
              className={cn(
                "w-full overflow-hidden rounded-[18px]",
                format === "post" ? "aspect-[4/5] max-w-72" : "aspect-[9/16] max-w-48 sm:max-w-60",
              )}
            >
              <Player show={shared} startAt={null} size={format === "post" ? "post" : "story"} />
            </div>
          </div>

          <div className="flex flex-col gap-6 p-6 sm:p-8">
            <div>
              <DialogTitle className="text-3xl leading-tight font-bold tracking-[-0.03em] squeeze">
                Share your {show.year}
              </DialogTitle>
              <DialogDescription className="mt-2 text-[15px] leading-relaxed text-ink-soft">
                The image and video are made on this device. Neither shows what you worked on.
              </DialogDescription>
            </div>

            <fieldset disabled={busy}>
              <legend className="sr-only">Format</legend>
              <div className="inline-flex rounded-full bg-wash p-1">
                {FORMATS.filter((f) => f.value !== "video" || canVideo).map((f) => (
                  <label
                    key={f.value}
                    className={cn(
                      "relative flex h-11 cursor-pointer items-center rounded-full px-5 text-[15px] font-medium has-focus-visible:outline-3 has-focus-visible:outline-ultra",
                      format === f.value
                        ? "bg-sheet shadow-[0_1px_2px_rgba(25,21,65,0.15)]"
                        : "text-ink-soft",
                    )}
                  >
                    <input
                      type="radio"
                      name="year-format"
                      className="sr-only"
                      checked={format === f.value}
                      onChange={() => setFormat(f.value)}
                    />
                    {f.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {show.dollars !== null && (
              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-[16px] bg-paper px-4 py-2.5">
                <span className="text-[15px] font-medium">
                  Add what it was worth (${formatInt(show.dollars)})
                </span>
                <input
                  type="checkbox"
                  checked={money}
                  disabled={busy}
                  onChange={(e) => setMoney(e.target.checked)}
                  className="size-5 shrink-0 accent-[#3D2BFF]"
                />
              </label>
            )}

            {format === "video" && !ready ? (
              <div>
                <Button onClick={busy ? () => abort.current?.abort() : record}>
                  {busy && <LoaderCircle className="animate-spin" aria-hidden />}
                  {busy ? "Stop recording" : "Make the video"}
                </Button>
                <p className="mt-2 text-sm text-ink-soft" aria-live="polite">
                  {busy
                    ? `Recording, ${Math.floor(seconds)} of ${total} seconds. Keep this tab in view.`
                    : `It records in real time, so it takes ${total} seconds.`}
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap gap-3">
                {"share" in navigator && (
                  <Button onClick={() => deliver("share")}>
                    <Share2 aria-hidden /> Share {format === "video" ? "video" : "image"}
                  </Button>
                )}
                <Button variant="outline" onClick={() => deliver("save")}>
                  <Download aria-hidden /> Save {format === "video" ? "video" : "image"}
                </Button>
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}

            <div className="flex items-start gap-5 border-t border-line pt-6">
              <div
                role="img"
                aria-label="QR code that opens your countdown"
                className="size-32 shrink-0 overflow-hidden rounded-[14px] border border-line [&_svg]:size-full"
                dangerouslySetInnerHTML={{ __html: qr }}
              />
              <div>
                <p className="text-[15px] font-medium">A link that plays it</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                  Scan it to open your countdown on your phone. The link holds how busy each day
                  was, your active days and your prompts{money ? ", and the dollar value" : ""}. It
                  has no project names, and our server never receives those numbers.
                </p>
                <Button variant="outline" size="sm" className="mt-3" onClick={copyLink}>
                  {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                  {copied ? "Copied" : "Copy link"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
