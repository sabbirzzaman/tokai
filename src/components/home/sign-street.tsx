import Link from "next/link";
import { Tube } from "@/components/neon-sign";
import { isAvailable } from "@/lib/availability";
import { CHAT_TOOLS, CODE_TOOLS, type Tool } from "@/lib/tools";
import { cn } from "@/lib/utils";

/** Signs on a real street never hang at the same height. */
const CORDS = ["lg:pt-6", "lg:pt-10", "lg:pt-5", "lg:pt-14", "lg:pt-8"];

function Sign({ tool, place }: { tool: Tool; place: number }) {
  const open = isAvailable(tool);
  return (
    <li className={cn("relative", CORDS[place % 5])}>
      {/* The cord it hangs from. */}
      <span aria-hidden className="absolute top-0 left-1/2 hidden h-full w-px bg-line lg:block" />
      <Link
        href={`/connect?tool=${tool.id}`}
        className={cn(
          "group relative flex min-h-14 items-center justify-between gap-4 border-2 px-5 py-3 transition-colors duration-200 lg:mx-auto lg:w-20 lg:flex-col lg:gap-8 lg:px-0 lg:pt-7 lg:pb-5",
          open
            ? "border-[#8feaff] bg-[#0a1a26] shadow-[0_0_0_1px_#1fb6e8,0_0_28px_rgb(47_230_255/0.35),inset_0_0_22px_rgb(47_230_255/0.2)]"
            : "border-line bg-night hover:border-[#6f74a8]",
        )}
      >
        <span
          className={cn(
            "font-tube text-2xl whitespace-nowrap lg:text-4xl lg:[writing-mode:vertical-rl]",
            open
              ? "text-neon [filter:url(#tube-open)] lg:text-[2.75rem]"
              : "text-[#878cb4] transition-colors duration-200 group-hover:text-ink",
          )}
        >
          {tool.name}
        </span>
        <span className={cn("text-sm font-semibold", open ? "text-neon" : "text-ink-soft")}>
          {open ? "Open" : "Soon"}
        </span>
      </Link>
    </li>
  );
}

/** Every AI as a shop sign on a side street: lit when you can connect it today. */
export function SignStreet() {
  const groups = [
    { title: "Coding agents", how: "Connect with one command", tools: CODE_TOOLS },
    { title: "Chat apps", how: "Connect with an export file", tools: CHAT_TOOLS },
  ];
  return (
    <div className="grid gap-12 lg:grid-cols-[5fr_3fr] lg:gap-10">
      <svg width="0" height="0" className="absolute" aria-hidden>
        <Tube id="tube-open" size={1.15} color="#18b9f0" />
      </svg>
      {groups.map((g, n) => (
        <div key={g.title}>
          <h3 className="text-lg font-semibold">{g.title}</h3>
          <p className="text-ink-soft">{g.how}</p>
          <ul
            className={cn(
              "mt-5 grid gap-3 sm:grid-cols-2 lg:items-start lg:gap-0 lg:border-t-2 lg:border-line",
              n === 0 ? "lg:grid-cols-5" : "lg:grid-cols-3",
            )}
          >
            {g.tools.map((t, i) => (
              <Sign key={t.id} tool={t} place={i + n * 3} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
