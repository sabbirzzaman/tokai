# TokAi

**Is your AI plan worth it?** TokAi reads the logs your coding agent already keeps on your computer and shows what that usage would cost at API prices, next to what you pay.

You also get active days, streaks, peak hours, top projects, a recap to tap through and a card to share.

## Try it

You need Claude Code and Node.js 20 or newer.

```bash
npx tokai-cli
```

It prints a summary and opens your stats at [usetokai.vercel.app](https://usetokai.vercel.app). To look around without your own data, open the site and pick the sample.

To check exactly what would be passed to the site, without opening a browser:

```bash
npx tokai-cli --json
```

To count once a day in the background and keep tokens that Claude Code would delete, run `npx tokai-cli track`. The totals stay in `~/.tokai` on your computer.

To see the same stats on your phone and other computers, run `npx tokai-cli login`. It connects that computer to a free TokAi account (you log in with GitHub) and sends its daily totals there once a day. This is optional.

Run `npx tokai-cli --help` for all options. The `tokai` package on npm is a different project.

## What works today

| AI                                             | Status                                            |
| ---------------------------------------------- | ------------------------------------------------- |
| Claude Code                                    | Works, with exact token counts                    |
| ChatGPT, Claude (chat apps)                    | Import pipeline built, export readers not written |
| Codex CLI, Gemini CLI, Cursor, Copilot, Gemini | Planned                                           |

## Privacy

- **Your chats stay on your computer.** The CLI reads Claude Code's logs in `~/.claude/projects` and its prompt history in `~/.claude/history.jsonl`, and outputs only daily numbers, model names and project folder names. It never outputs messages, code or file contents.
- **The hand-off to the site isn't uploaded.** The totals travel in the part of the link after `#`, which browsers don't send to servers. The page reads it, then clears it from the address bar.
- **Without an account, your stats are saved in your browser only.** You can delete everything from the stats page. There are no analytics.
- **With an account, only daily totals are uploaded:** prompts, sessions, tokens, models, hours and, unless you turn them off, folder names. The database rejects anything else. The account also holds your GitHub name, username, user ID, picture link and email address, and when and from where you logged in. You can see and delete all of it on your account page. [Everything we keep](https://usetokai.vercel.app/privacy).
- **The share card is drawn in your browser too.** It has numbers only, never project names, and nothing is uploaded to make it.

To check this yourself, start with [`cli/src/claude-code.ts`](cli/src/claude-code.ts) and [`cli/src/history.ts`](cli/src/history.ts) (what is counted), [`cli/src/index.ts`](cli/src/index.ts) (what is read and passed on), [`cli/src/account.ts`](cli/src/account.ts) and [`supabase/migrations`](supabase/migrations) (what an account gets) and [`src/lib/card.ts`](src/lib/card.ts) (what a share card contains).

## About the numbers

- **Dollar figures aren't a bill.** They are your tokens priced at public API list prices, kept in [`src/lib/pricing.ts`](src/lib/pricing.ts) with the date they were last checked. Models without a known price are listed as not priced.
- **Tokens may be recent only.** Claude Code deletes its detailed logs after 30 days by default. Active days and prompts go back further, but tokens and dollars may only cover the last month. Its [`cleanupPeriodDays`](https://code.claude.com/docs/en/settings-reference#cleanupperioddays) setting keeps them longer.
- **Plan comparisons are like for like.** When some days have no token counts, your plan's price is scaled down to the days that do.
- **There's a New Year countdown.** `/2026` turns your year into 12 seconds: a dark city gets its power back, a month every second, and at zero every active day is a beam of light over it. Press Play and it has music, made in your browser as well. The image, video and link are made in your browser. A shared link holds how busy each day was and your totals, with no project names, in the part after `#` that never reaches the server.
- **Importing twice is safe.** Each day is stored once per AI and never added twice. If Claude Code has deleted a day's logs since your last import, the saved numbers stay.

## Development

You need Node.js 22 or newer.

```bash
git clone https://github.com/sabbirzzaman/tokai.git
cd tokai
npm install
npm run dev
```

Then, in a second terminal, count your own logs and open them on your local copy:

```bash
npm run cli -- --site http://localhost:3000
```

Accounts are optional and off by default. To work on them, make a Supabase project with GitHub login, run the files in `supabase/migrations` in order, and copy `.env.example` to `.env.local` with your project's URL and publishable key.

Other commands:

```bash
npm test           # unit tests
npm run typecheck
npm run lint
npm run build:cli  # bundles the CLI to cli/dist/tokai.mjs
```

The site is Next.js, TypeScript and Tailwind. The CLI lives in `cli/` and shares its pricing and data format with the site through `src/lib`.

Contributions are welcome, especially readers for other AI tools. Please check the format against a real log or export first, and add tests with a small made-up sample. Never commit real logs or exports.

## License

[MIT](LICENSE).

TokAi is an independent project, not affiliated with Anthropic, OpenAI or any other AI company.
