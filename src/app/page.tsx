import { cacheLife } from "next/cache";
import Link from "next/link";
import { Check, Lock, X } from "lucide-react";
import { HeroCountdown } from "@/components/countdown/hero-countdown";
import { SendLink } from "@/components/countdown/send-link";
import { Logo } from "@/components/logo";
import { SampleButton } from "@/components/sample-button";
import { SiteHeader } from "@/components/site-header";
import { Tally } from "@/components/tally";
import { AccuracyBadge, ToolAvatar } from "@/components/tool-avatar";
import { buttonVariants } from "@/components/ui/button";
import { CLI_COMMAND, CLI_TOOLS } from "@/lib/agent-prompt";
import { isAvailable } from "@/lib/availability";
import { COUNTDOWN_YEAR, countdownSeason } from "@/lib/season";
import { CHAT_TOOLS, CODE_TOOLS, TOOLS, type Tool, type ToolId } from "@/lib/tools";
import { cn } from "@/lib/utils";

// A sample month for the hero: which AI led each active day.
const HERO_DAYS: ToolId[] = [
  "claude-code",
  "chatgpt",
  "claude-code",
  "claude-code",
  "claude",
  "chatgpt",
  "claude-code",
  "claude-code",
  "chatgpt",
  "claude-code",
  "claude",
  "claude-code",
  "claude-code",
  "chatgpt",
  "claude-code",
  "claude-code",
  "claude",
  "claude-code",
  "chatgpt",
  "claude-code",
  "claude-code",
  "claude-code",
  "chatgpt",
];

const STEPS = [
  {
    title: "Pick your AI",
    body: "ChatGPT, Claude, Gemini, or the coding agent you live in. Start with one and add the rest later.",
  },
  {
    title: "Bring your history",
    body: "Run npx tokai-cli for your coding agent, or drop in a chat export. It's read on your device.",
  },
  {
    title: "See what it's worth",
    body: "Your usage priced at API rates next to your plan, plus streaks, peak hours and where your prompts went.",
  },
];

const FAQ = [
  {
    q: "How is the dollar number worked out?",
    a: "Coding agents log exact token counts per model. TokAi prices them at the public API list prices, cache reads and writes included, and compares that with the plan you say you pay for. It's what the same usage would cost on pay-as-you-go, not a bill.",
  },
  {
    q: "Why can't I just sign in with my AI account?",
    a: "None of the AI companies offer a way for other apps to read your usage. Export files and your own local logs are the only sources that hold your real history.",
  },
  {
    q: "Why are chat app tokens marked as estimates?",
    a: "Chat exports have your messages and timestamps but no token counts, so TokAi estimates them at about four characters per token. Coding agents log exact usage, so those numbers are exact. Every stat says which kind it is.",
  },
  {
    q: "Will importing the same file twice double my numbers?",
    a: "No. Each day is stored once per AI. Importing again updates those days instead of adding to them.",
  },
  {
    q: "Where does my data go?",
    a: "It stays on your device. Your browser keeps the daily totals and discards the rest, and you can delete everything from the dashboard at any time. The one exception is the share card: when you open the share screen, the numbers on the card go to our server to draw the image. Your chats and project names never do.",
  },
];

function ToolRow({ tool }: { tool: Tool }) {
  const soon = !isAvailable(tool);
  return (
    <li>
      <Link
        href={`/connect?tool=${tool.id}`}
        className="group flex min-h-16 items-center gap-4 px-5 py-3 transition-colors hover:bg-paper"
      >
        <ToolAvatar tool={tool.id} className={cn(soon && "opacity-45")} />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold">{tool.name}</span>
          <span className="block text-sm text-ink-soft">
            {tool.method === "export"
              ? "Upload an export file"
              : CLI_TOOLS.includes(tool.id)
                ? "Run one command"
                : "Read from its local logs"}
          </span>
        </span>
        {soon ? (
          <span className="text-sm text-ink-soft">Coming soon</span>
        ) : (
          <AccuracyBadge accuracy={tool.accuracy} />
        )}
      </Link>
    </li>
  );
}

function Hero() {
  return (
    <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 pt-10 pb-20 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-16 lg:pb-28">
      <div>
        <h1 className="text-[clamp(3rem,7.2vw,6.25rem)] leading-[0.9] font-extrabold tracking-[-0.025em] text-balance squeeze">
          Is your AI plan worth it?
        </h1>
        <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-ink-soft sm:text-xl">
          See what your coding agent would cost at API prices, next to what you pay. Plus streaks,
          peak hours and where your prompts go across ChatGPT, Claude and your coding tools. Your
          chats never leave your device.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href="/connect?tool=claude-code" className={buttonVariants({ size: "lg" })}>
            Get your number
          </Link>
          <SampleButton variant="outline" size="lg" />
        </div>
        <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-soft">
          One command:
          <code className="rounded-full bg-ink px-3 py-1 font-mono text-[13px] text-white">
            {CLI_COMMAND}
          </code>
          No account, no upload.
        </p>
      </div>

      <figure className="relative rounded-[32px] bg-sheet p-6 shadow-[0_1px_0_#dfddec,0_30px_60px_-30px_rgba(25,21,65,0.25)] sm:p-9">
        <figcaption className="flex items-baseline justify-between gap-4">
          <span className="text-[15px] font-semibold">November</span>
          <span className="rounded-full bg-wash px-2.5 py-1 text-xs text-ink-soft">Sample</span>
        </figcaption>
        <Tally
          animate
          duration={1600}
          className="mt-7 gap-x-4 gap-y-4"
          groupClassName="h-[clamp(3.25rem,7vw,4.75rem)] w-[clamp(3rem,6.4vw,4.4rem)]"
          strokeWidth={5}
          label="Tally of 23 active days in a sample month"
          marks={HERO_DAYS.map((t) => ({ color: TOOLS[t].color }))}
        />
        <div className="mt-8 flex items-end gap-3">
          <span className="text-[clamp(4rem,9vw,6.5rem)] leading-[0.8] font-bold num">23</span>
          <span className="pb-1 text-lg leading-tight text-ink-soft">
            active days
            <br />
            out of 30
          </span>
        </div>
        <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-soft">
          {(["claude-code", "chatgpt", "claude"] as const).map((t) => (
            <li key={t} className="flex items-center gap-2">
              <span className="h-3 w-1.5 rounded-full" style={{ background: TOOLS[t].color }} />
              {TOOLS[t].name}
            </li>
          ))}
        </ul>
        <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[22px] bg-ultra px-5 py-4 text-white">
          <span className="text-[clamp(2.5rem,5vw,3.25rem)] leading-none font-bold num">$612</span>
          <span className="text-sm leading-tight text-white/80">
            of Claude Code
            <br />
            at API prices
          </span>
          <span className="ml-auto rounded-full bg-sun px-3.5 py-1.5 text-sm font-bold text-ink">
            3.1× a $200 plan
          </span>
        </div>
      </figure>
    </section>
  );
}

function SeasonHero() {
  return (
    <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 pt-10 pb-20 sm:px-8 lg:grid-cols-[1.25fr_1fr] lg:pt-14 lg:pb-24">
      <div>
        <h1 className="text-[clamp(3rem,7.2vw,6.25rem)] leading-[0.9] font-extrabold tracking-[-0.025em] text-balance squeeze">
          Your {COUNTDOWN_YEAR} with AI, in 12 seconds.
        </h1>
        <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-ink-soft sm:text-xl">
          A New Year&apos;s countdown made from your own year. Every second is a month, and every
          day you used Claude Code is a firework. Start it at 11:59:48 on December 31 and it lands
          on midnight.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link
            href="/connect?tool=claude-code"
            className={cn(buttonVariants({ size: "lg" }), "pointer-coarse:hidden")}
          >
            Make my countdown
          </Link>
          <SendLink size="lg" className="hidden pointer-coarse:inline-flex" />
          <SampleButton variant="outline" size="lg">
            See sample stats
          </SampleButton>
        </div>
        <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-soft pointer-coarse:hidden">
          One command:
          <code className="rounded-full bg-ink px-3 py-1 font-mono text-[13px] text-white">
            {CLI_COMMAND}
          </code>
          No account, no upload.
        </p>
        <p className="mt-5 hidden text-sm text-ink-soft pointer-coarse:block">
          It takes one command on the computer where you use Claude Code. No account, no upload.
        </p>
      </div>
      <HeroCountdown />
    </section>
  );
}

/** Cached for an hour at a time, so the page changes by itself when the season does. */
export default async function Home() {
  "use cache";
  cacheLife("hours");
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        {countdownSeason(new Date()) ? <SeasonHero /> : <Hero />}

        {/* How it works */}
        <section id="how" className="scroll-mt-8 border-y border-line bg-sheet">
          <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8">
            <h2 className="max-w-2xl text-4xl leading-[1] font-bold tracking-[-0.035em] squeeze sm:text-5xl">
              Three steps, about two minutes.
            </h2>
            <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
              {STEPS.map((s, i) => (
                <li key={s.title} className="relative">
                  <span className="block text-7xl leading-none font-bold num text-ultra">
                    {i + 1}
                  </span>
                  <h3 className="mt-4 text-xl font-semibold">{s.title}</h3>
                  <p className="mt-2 max-w-xs leading-relaxed text-ink-soft">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Supported AIs */}
        <section
          id="pick"
          className="mx-auto w-full max-w-6xl scroll-mt-8 px-5 py-20 sm:px-8 sm:py-24"
        >
          <div className="grid gap-10">
            <div>
              <h2 className="text-4xl leading-[1] font-bold tracking-[-0.035em] squeeze sm:text-5xl">
                Pick the AIs you use.
              </h2>
              <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-soft">
                Coding agents keep exact logs on your computer, so one command gets you exact
                numbers, priced at API rates. Chat apps can&apos;t count their own history, so their
                official export files are the honest source: they make a great year in review.
              </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {[
                { title: "Chat apps", sub: "Connect with an export file", tools: CHAT_TOOLS },
                {
                  title: "Coding agents",
                  sub: "Connect with one command",
                  tools: CODE_TOOLS,
                },
              ].map((g) => (
                <div
                  key={g.title}
                  className="overflow-hidden rounded-[24px] border border-line bg-sheet"
                >
                  <div className="px-5 pt-5 pb-3">
                    <h3 className="text-lg font-semibold">{g.title}</h3>
                    <p className="text-sm text-ink-soft">{g.sub}</p>
                  </div>
                  <ul className="divide-y divide-line border-t border-line">
                    {g.tools.map((t) => (
                      <ToolRow key={t.id} tool={t} />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Privacy */}
        <section id="privacy" className="scroll-mt-8 bg-ink text-white">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[1.1fr_1fr]">
            <div>
              <Lock className="size-8 text-sun" aria-hidden />
              <h2 className="mt-6 text-4xl leading-[1] font-bold tracking-[-0.035em] squeeze sm:text-6xl">
                Your chats stay in this tab.
              </h2>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/75">
                Your browser opens the file, counts what happened and when, and throws the rest
                away. Only daily totals are saved, on this device. Nothing you wrote is ever
                uploaded.
              </p>
            </div>
            <div className="grid gap-4 self-center sm:grid-cols-2">
              <div className="rounded-[24px] bg-white/8 p-6">
                <h3 className="font-semibold">TokAi counts</h3>
                <ul className="mt-4 space-y-3 text-white/80">
                  {[
                    "Days and hours you were active",
                    "Prompts and sessions",
                    "Token totals",
                    "Model and project names",
                    "Your plan price, if you add it",
                  ].map((x) => (
                    <li key={x} className="flex gap-3">
                      <Check className="mt-0.5 size-5 shrink-0 text-mint" aria-hidden />
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-[24px] bg-white/8 p-6">
                <h3 className="font-semibold">TokAi never keeps</h3>
                <ul className="mt-4 space-y-3 text-white/80">
                  {[
                    "What you wrote",
                    "What the AI replied",
                    "Your code or files",
                    "Your account details",
                  ].map((x) => (
                    <li key={x} className="flex gap-3">
                      <X className="mt-0.5 size-5 shrink-0 text-pop" aria-hidden />
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Share */}
        <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-2">
          <div className="order-2 lg:order-1">
            {/* eslint-disable-next-line @next/next/no-img-element -- generated PNG, not a static asset */}
            <img
              src="/api/card?sample=1&theme=pop"
              alt="Sample share card showing the month's AI coding value at API prices compared with a $200 plan, active days, prompts, streak, peak hour and which AIs were used"
              width={1080}
              height={1350}
              className="mx-auto w-full max-w-sm -rotate-2 rounded-[28px] shadow-[0_40px_80px_-40px_rgba(25,21,65,0.5)]"
              loading="lazy"
            />
          </div>
          <div className="order-1 lg:order-2">
            <h2 className="text-4xl leading-[1] font-bold tracking-[-0.035em] squeeze sm:text-5xl">
              Made for the group chat.
            </h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-soft">
              Every week, month and year comes with a recap you can tap through and a card you can
              post: what your AI was worth, how often you showed up, and when. Only numbers
              you&apos;ve already seen.
            </p>
            <SampleButton className="mt-8" size="lg">
              Play the sample recap
            </SampleButton>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t border-line bg-sheet">
          <div className="mx-auto w-full max-w-3xl px-5 py-20 sm:px-8">
            <h2 className="text-4xl leading-[1] font-bold tracking-[-0.035em] squeeze">
              Questions
            </h2>
            <div className="mt-8 divide-y divide-line border-y border-line">
              {FAQ.map((f) => (
                <details key={f.q} className="group py-1">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-6 rounded-lg text-lg font-semibold [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span
                      aria-hidden
                      className="grid size-8 shrink-0 place-items-center rounded-full bg-wash text-xl leading-none transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="pb-5 leading-relaxed text-ink-soft">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-4 px-5 py-10 text-sm text-ink-soft sm:px-8">
        <Logo />
        <p>Counts how you use AI. Never reads what you said.</p>
      </footer>
    </>
  );
}
