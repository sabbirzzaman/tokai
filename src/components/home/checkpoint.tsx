import { Lock } from "lucide-react";
import { GateArt } from "@/components/city/gate-art";
import { SAMPLE_DAY } from "@/lib/sample-day";

const STAYS = ["What you wrote", "What the AI replied", "Your code and files", "Your Claude login"];

/** Written out by hand-sized pieces, so it reads well at phone width. */
function DayFile() {
  const { d, prompts, sessions, models, projects, h, ...tokens } = SAMPLE_DAY;
  const rows: [string, unknown][] = [
    ["d", d],
    ["prompts", prompts],
    ["sessions", sessions],
    ...Object.entries(tokens),
    ["models", models],
    ["projects", projects],
    ["h", h],
  ];
  return (
    <pre className="overflow-hidden font-mono text-[13px] leading-[1.75] break-words whitespace-pre-wrap text-ink-soft">
      {rows.map(([key, value]) => (
        <span key={key} className="block pl-4 -indent-4">
          <span className="text-neon">{key}</span>{" "}
          <span className="text-ink">{JSON.stringify(value).replace(/([,:])/g, "$1 ")}</span>
        </span>
      ))}
    </pre>
  );
}

/** Privacy as a checkpoint: what stays behind, the gate, and what goes through. */
export function Checkpoint() {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_20rem_1.25fr] lg:gap-6">
      <div className="lg:text-right">
        <h3 className="text-lg font-semibold">Stays on your computer</h3>
        <ul className="mt-4 space-y-3 text-2xl font-medium text-ink-soft">
          {STAYS.map((x) => (
            <li key={x} className="flex items-center gap-3 lg:justify-end">
              <Lock className="size-4 shrink-0 text-pop lg:order-2" aria-hidden />
              {x}
            </li>
          ))}
        </ul>
      </div>
      <GateArt className="mx-auto w-full max-w-72 lg:max-w-none" />
      <figure className="rounded-[8px] border border-line bg-sheet p-5 sm:p-6">
        <figcaption>
          <h3 className="text-lg font-semibold">Goes through</h3>
          <p className="mt-1 text-sm text-ink-soft">
            A sample day, with everything the command writes about it.
          </p>
        </figcaption>
        <div className="mt-4 border-t border-line pt-4">
          <DayFile />
        </div>
      </figure>
    </div>
  );
}
