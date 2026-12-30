import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";
import { ACCOUNTS_ON } from "@/lib/account-config";
import { EMAIL, REPO } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What TokAi reads, what it keeps and where, and how to delete it.",
};

const LINK = "text-neon underline underline-offset-4 hover:text-ink";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-2xl font-semibold">{title}</h2>
      <div className="mt-4 space-y-4 leading-relaxed text-ink-soft [&_li]:pl-1 [&_strong]:font-semibold [&_strong]:text-ink [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-10 pb-24 sm:px-8 lg:pt-16">
        <h1 className="max-w-3xl text-5xl leading-[0.95] font-bold squeeze text-balance sm:text-6xl">
          TokAi counts. It doesn&apos;t read along.
        </h1>
        <div className="mt-12 max-w-2xl space-y-12">
          <Part title="On your computer">
            <p>
              <code className="font-mono text-ink">npx tokai-cli</code> reads the logs your coding
              agent keeps and adds them up per day: prompts, sessions, tokens, models, hours and
              folder names. Your messages, the AI&apos;s replies, your code and your files are never
              part of the result{ACCOUNTS_ON ? ", with or without an account" : ""}.
            </p>
          </Part>

          <Part title={ACCOUNTS_ON ? "Without an account" : "In your browser"}>
            <p>
              <strong>Nothing is uploaded.</strong> The totals reach this site in the part of the
              link after #, which browsers don&apos;t send to servers. They&apos;re saved in your
              browser only, with the plan price and sound setting you pick, and you can delete them
              under &quot;Your data&quot; on the stats page. Share cards and videos are made in your
              browser too.
            </p>
          </Part>

          {ACCOUNTS_ON && (
            <Part title="With an account">
              <p>An account is optional. If you make one, we store:</p>
              <ul>
                <li>
                  <strong>From GitHub:</strong> your name, username, user ID, email address and a
                  link to your profile picture. We can&apos;t see your code or private repositories.
                </li>
                <li>
                  <strong>Logins:</strong> when you logged in, from which browser and IP address.
                </li>
                <li>
                  <strong>Computers you connect:</strong> a name you choose, a scrambled ID, and
                  when each last sent something.
                </li>
                <li>
                  <strong>Daily totals from those computers:</strong> the counts listed above. You
                  can leave folder names out.
                </li>
              </ul>
              <p>
                It&apos;s used to log you in and show you your stats, and for nothing else. We
                don&apos;t sell it, share it or show it to other people. The numbers aren&apos;t
                encrypted so that only you can read them: whoever runs TokAi could technically open
                the database.
              </p>
              <p>
                <strong>Deleting:</strong> your account page shows all of it. There you can remove a
                computer with everything it sent, or delete the whole account. That happens right
                away and can&apos;t be undone.
              </p>
            </Part>
          )}

          <Part title="Other companies involved">
            <p>
              The site runs on Vercel{ACCOUNTS_ON && ", and accounts are stored at Supabase"}. Like
              any web host, {ACCOUNTS_ON ? "they see" : "it sees"} the IP address of visitors and{" "}
              {ACCOUNTS_ON ? "keep" : "keeps"} technical logs for a while. We use no ads and no
              cookies.
            </p>
            <p>
              <strong>Page visits are counted</strong> with Vercel Web Analytics: which page and
              when, the site you came from, your rough location, and your device and browser. Your
              stats are never part of that
              {ACCOUNTS_ON && ", and visits aren't linked to your account"}.
            </p>
          </Part>

          <Part title="Check it, or ask">
            <p>
              All the code is{" "}
              <a href={REPO} className={LINK}>
                on GitHub
              </a>
              . For questions, or anything about your data, write to{" "}
              <a href={`mailto:${EMAIL}`} className={LINK}>
                {EMAIL}
              </a>
              .
            </p>
            <p>Last changed on December 31, 2026.</p>
          </Part>
        </div>
      </main>
    </>
  );
}
