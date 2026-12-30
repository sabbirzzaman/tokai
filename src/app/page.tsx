import { cacheLife } from "next/cache";
import Link from "next/link";
import { Plus } from "lucide-react";
import { CityHero, EnterButton } from "@/components/city/city-hero";
import { CopyCommand } from "@/components/copy-command";
import { SendLink } from "@/components/countdown/send-link";
import { Checkpoint } from "@/components/home/checkpoint";
import { Postcard } from "@/components/home/postcard";
import { SignStreet } from "@/components/home/sign-street";
import { SampleTerminal } from "@/components/home/terminal";
import { Logo } from "@/components/logo";
import { NeonSign } from "@/components/neon-sign";
import { SampleButton } from "@/components/sample-button";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";
import { ACCOUNTS_ON } from "@/lib/account-config";
import { CLI_COMMAND } from "@/lib/agent-prompt";
import { REPO } from "@/lib/brand";
import { COUNTDOWN_YEAR, countdownSeason } from "@/lib/season";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    title: "Run it",
    body: "It reads Claude Code's logs and prompt history on your computer. No account, and all it needs is Node.js 20 or newer.",
  },
  {
    title: "Check the totals",
    body: "They're printed before anything opens, so you see your numbers first.",
  },
  {
    title: "Walk in",
    body: "Your browser opens your stats: your year at API prices next to your plan, streaks and peak hours. The city on this page becomes yours.",
  },
];

const FAQ = [
  {
    q: "How is the dollar number worked out?",
    a: "Coding agents log exact token counts per model. TokAi prices them at the public API list prices, cache reads and writes included, and compares that with the plan you say you pay for. It's what the same usage would cost on pay-as-you-go, not a bill.",
  },
  {
    q: "Why do the dollars cover fewer days than my activity?",
    a: "Claude Code deletes its detailed logs after 30 days unless you raise cleanupPeriodDays in its settings. Your prompt history stays, so TokAi can still count your active days and prompts, but only the days with full logs can be priced. It always says how many days the dollars cover.",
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
    a: `It stays on your device. Your browser keeps the daily totals, and you can delete them from the stats page at any time. Share cards and videos are made in your browser too.${ACCOUNTS_ON ? " Only if you make an account and connect a computer are its daily totals stored on our server." : ""}`,
  },
  ...(ACCOUNTS_ON
    ? [
        {
          q: "Do I need an account?",
          a: "No, everything works without one. An account is for seeing the same stats on all your devices: run npx tokai-cli login once, and that computer sends its daily totals once a day. You log in with GitHub, can leave folder names out, and can delete all of it on your account page.",
        },
      ]
    : []),
];

function Command() {
  return (
    <p className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-ink pointer-coarse:hidden">
      One command:
      <code className="border border-line bg-night px-3 py-1 font-mono text-[13px] text-white">
        {CLI_COMMAND}
      </code>
      No account, no upload.
    </p>
  );
}

const HEADLINE = "text-[clamp(2.5rem,6vw,5rem)] leading-[1.04] font-semibold text-balance squeeze";
const SECTION = "mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 sm:py-28";
const TITLE = "max-w-3xl text-4xl leading-[1.05] font-semibold text-balance squeeze sm:text-5xl";
const LEAD = "mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-balance text-ink/80";

function Hero() {
  return (
    <section className="mx-auto max-w-4xl px-5 pt-6 text-center sm:px-8">
      <h1 className={HEADLINE}>
        Is your AI plan <NeonSign>worth it?</NeonSign>
      </h1>
      <p className={LEAD}>
        See what your coding agent would cost at API prices, next to what you pay. Your chats never
        leave your device.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-4">
        <Link href="/connect?tool=claude-code" className={buttonVariants({ size: "lg" })}>
          Get your number
        </Link>
        <EnterButton />
      </div>
      <Command />
    </section>
  );
}

function SeasonHero() {
  return (
    <section className="mx-auto max-w-4xl px-5 pt-6 text-center sm:px-8">
      <h1 className={HEADLINE}>
        Your {COUNTDOWN_YEAR} with AI is <NeonSign>a city</NeonSign>
      </h1>
      <p className={LEAD}>
        Every week you used Claude Code is a building. The busier the week, the taller it gets. Go
        through the gate and count your year down to {COUNTDOWN_YEAR + 1}.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-4">
        <Link
          href="/connect?tool=claude-code"
          className={cn(buttonVariants({ size: "lg" }), "pointer-coarse:hidden")}
        >
          Build my city
        </Link>
        <SendLink size="lg" className="hidden pointer-coarse:inline-flex" />
        <EnterButton />
      </div>
      <Command />
      <p className="mt-5 hidden text-sm text-ink pointer-coarse:block">
        It takes one command on the computer where you use Claude Code. No account, no upload.
      </p>
    </section>
  );
}

/** Cached for an hour at a time, so the page changes by itself when the season does. */
export default async function Home() {
  "use cache";
  cacheLife("hours");
  const today = new Date();
  const season = countdownSeason(today) !== null;
  const year = season ? COUNTDOWN_YEAR : today.getFullYear();
  return (
    <>
      <main className="flex-1">
        <CityHero year={year} countdown={season}>
          <SiteHeader />
          {season ? <SeasonHero /> : <Hero />}
        </CityHero>

        <section
          id="how"
          data-cursor="Speedrunner"
          className="scroll-mt-4 border-t border-line bg-paper"
        >
          <div className={SECTION}>
            <h2 className={TITLE}>One command builds it.</h2>
            <div className="mt-12 grid items-center gap-12 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
              <SampleTerminal today={today} />
              <ol className="space-y-8">
                {STEPS.map((s, i) => (
                  <li key={s.title} className="flex gap-5">
                    {/* Drawn by CSS: typed into the list, text readers show "1. 1". */}
                    <span
                      data-step={i + 1}
                      className="w-6 shrink-0 text-3xl leading-none font-semibold num text-pop before:content-[attr(data-step)]"
                    />
                    <div>
                      <h3 className="text-xl leading-tight font-semibold">{s.title}</h3>
                      <p className="mt-2 leading-relaxed text-ink-soft">{s.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section id="pick" data-cursor="Collector" className="scroll-mt-4 bg-paper">
          <div className={cn(SECTION, "sm:pt-8")}>
            <h2 className={TITLE}>Claude Code is open. More signs are going up.</h2>
            <p className="mt-5 mb-14 max-w-2xl text-lg leading-relaxed text-ink-soft">
              Each AI keeps its history differently, so a sign only lights up once we&apos;ve
              checked its real format.
            </p>
            <SignStreet />
          </div>
        </section>

        <section
          id="privacy"
          data-cursor="Secret keeper"
          className="scroll-mt-4 border-y border-line bg-night"
        >
          <div className={SECTION}>
            <h2 className={cn(TITLE, "mx-auto text-center")}>
              Only the counts get through the gate.
            </h2>
            <div className="mt-14">
              <Checkpoint />
            </div>
            <p className="mx-auto mt-14 max-w-2xl text-center text-lg leading-relaxed text-ink-soft">
              Model and folder names are the only words in there, and it&apos;s all kept in your
              browser, not on a server
              {ACCOUNTS_ON && ", unless you make an account to see it on all your devices"}. Read{" "}
              <Link
                href="/privacy"
                className="text-neon underline underline-offset-4 hover:text-ink"
              >
                what we keep
              </Link>
              , or don&apos;t take our word for it:{" "}
              <a href={REPO} className="text-neon underline underline-offset-4 hover:text-ink">
                read the code
              </a>
              .
            </p>
          </div>
        </section>

        <section data-cursor="Show-off" className="bg-paper">
          <div
            className={cn(SECTION, "grid items-center gap-12 lg:grid-cols-[1fr_1.7fr] lg:gap-16")}
          >
            <div>
              <h2 className={TITLE}>No two cities look alike.</h2>
              <p className="mt-5 text-lg leading-relaxed text-ink-soft">
                The week you shipped, the holiday you took, the month you went quiet: it all shows
                in the skyline. Send yours to a friend and compare.
              </p>
              <SampleButton className="mt-8" size="lg" variant="outline">
                Look around with sample data
              </SampleButton>
            </div>
            <Postcard year={year} />
          </div>
        </section>

        <section data-cursor="Curious mind" className="border-t border-line bg-paper">
          <div className={cn(SECTION, "grid gap-10 lg:grid-cols-[1fr_1.7fr] lg:gap-16")}>
            <h2 className={TITLE}>Questions</h2>
            <div className="divide-y divide-line border-y border-line">
              {FAQ.map((f) => (
                <details key={f.q} className="group">
                  <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-3 text-lg font-semibold transition-colors group-open:text-neon hover:text-neon [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <Plus
                      aria-hidden
                      className="size-5 shrink-0 text-pop transition-transform duration-200 group-open:rotate-45"
                    />
                  </summary>
                  <p className="max-w-2xl pb-6 leading-relaxed text-ink-soft">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section data-cursor="City planner" className="border-t border-line bg-night">
          <div className={cn(SECTION, "text-center")}>
            <h2 className={cn(TITLE, "mx-auto")}>Your year is already on your computer.</h2>
            <p className="mt-5 text-lg text-ink-soft">
              If you use Claude Code, the city is there. This just draws it.
            </p>
            <CopyCommand className="mx-auto mt-9 max-w-lg pointer-coarse:hidden" />
            <SendLink size="lg" className="mt-9 hidden pointer-coarse:inline-flex" />
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-night">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-4 px-5 py-8 text-sm text-ink-soft sm:px-8">
          <Logo />
          <p>Counts how you use AI. Never reads what you said.</p>
          <Link href="/privacy" className="py-2 hover:text-ink sm:ml-auto">
            Privacy
          </Link>
          <a href={REPO} className="py-2 hover:text-ink">
            Code on GitHub
          </a>
        </div>
      </footer>
    </>
  );
}
