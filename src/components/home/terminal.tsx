import { CLI_COMMAND } from "@/lib/agent-prompt";
import { formatInt } from "@/lib/format";
import { formatUsd } from "@/lib/pricing";
import { sampleRecords } from "@/lib/sample";
import { apiValue } from "@/lib/value";

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** What the command prints, word for word, with the sample year's numbers. */
export function SampleTerminal({ today }: { today: Date }) {
  const year = String(today.getFullYear());
  const days = sampleRecords(today)
    .filter((r) => r.tool === "claude-code" && r.d.startsWith(year) && r.prompts > 0)
    .sort((a, b) => a.d.localeCompare(b.d));
  const { dollars, pricedTokens } = apiValue(days);
  const prompts = days.reduce((sum, d) => sum + d.prompts, 0);
  return (
    <figure className="overflow-hidden rounded-[8px] border border-line bg-night">
      <figcaption className="flex items-center justify-between border-b border-line px-5 py-3 text-sm text-ink-soft">
        Terminal
        <span className="text-sun">Sample numbers</span>
      </figcaption>
      <div className="px-5 py-6 font-mono text-[13px] leading-[1.9] text-ink-soft sm:px-7 sm:py-8 sm:text-[15px]">
        <p className="text-ink">
          <span aria-hidden className="mr-3 text-pop select-none">
            $
          </span>
          {CLI_COMMAND}
        </p>
        <p className="mt-5">
          Claude Code, {days[0]?.d} to {days.at(-1)?.d}
        </p>
        <p>
          {formatInt(days.length)} active days · {formatInt(prompts)} prompts ·{" "}
          {compact.format(pricedTokens)} tokens
        </p>
        <p className="text-neon">{formatUsd(dollars)} at API list prices</p>
        <p className="mt-5">Opened your stats in the browser. Only these totals were sent to it.</p>
      </div>
    </figure>
  );
}
