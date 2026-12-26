# TokAi

**Is your AI plan worth it?** TokAi reads the logs your coding agent already keeps on your computer and shows what that usage would cost at API prices, next to what you pay.

You also get active days, streaks, peak hours, top projects, a recap to tap through and a card to share.

> TokAi is new and in active development. The site is at [usetokai.vercel.app](https://usetokai.vercel.app). The CLI will be on npm as `tokai-cli`; until then, run it from source as shown below. The `tokai` package on npm is a different project.

## Try it

You need Node.js 20.9 or newer.

```bash
git clone https://github.com/sabbirzzaman/tokai.git
cd tokai
npm install
npm run dev
```

Then, in a second terminal:

```bash
npm run cli -- --site http://localhost:3000
```

It prints a summary and opens your stats on your local copy of the site. To look around without your own data, open the site and pick the sample.

To see the numbers without opening a browser, or to check exactly what would be passed to the site:

```bash
npm run cli -- --json
```

Run `npm run cli -- --help` for all options.

## What works today

| AI                                             | Status                                            |
| ---------------------------------------------- | ------------------------------------------------- |
| Claude Code                                    | Works, with exact token counts                    |
| ChatGPT, Claude (chat apps)                    | Import pipeline built, export readers not written |
| Codex CLI, Gemini CLI, Cursor, Copilot, Gemini | Planned                                           |

## Privacy

- **Your chats stay on your computer.** The CLI reads Claude Code's logs in `~/.claude/projects` and its prompt history in `~/.claude/history.jsonl`, and outputs only daily numbers, model names and project folder names. It never outputs messages, code or file contents.
- **The hand-off to the site isn't uploaded.** The totals travel in the part of the link after `#`, which browsers don't send to servers. The page reads it, then clears it from the address bar.
- **Your stats are saved in your browser only.** There are no accounts and no analytics. You can delete everything from the dashboard.
- **One exception: the share card.** Opening the share screen sends the totals shown on the card to the site's server, which draws the image. Project names are never included.

To check this yourself, start with [`cli/src/claude-code.ts`](cli/src/claude-code.ts) and [`cli/src/history.ts`](cli/src/history.ts) (what is counted), [`cli/src/index.ts`](cli/src/index.ts) (what is read and passed on) and [`src/lib/card.ts`](src/lib/card.ts) (what a share card contains).

## About the numbers

- **Dollar figures aren't a bill.** They are your tokens priced at public API list prices, kept in [`src/lib/pricing.ts`](src/lib/pricing.ts) with the date they were last checked. Models without a known price are listed as not priced.
- **Tokens may be recent only.** Claude Code deletes its detailed logs after 30 days by default. Active days and prompts go back further, but tokens and dollars may only cover the last month. Its [`cleanupPeriodDays`](https://code.claude.com/docs/en/settings-reference#cleanupperioddays) setting keeps them longer.
- **Plan comparisons are like for like.** When some days have no token counts, your plan's price is scaled down to the days that do.
- **There's a New Year countdown.** `/2026` turns your year into 12 seconds: every second is a month and every active day is a firework. The image, video and link are made in your browser. A shared link holds how busy each day was and your totals, with no project names, in the part after `#` that never reaches the server.
- **Importing twice is safe.** Each day is stored once per AI and never added twice. If Claude Code has deleted a day's logs since your last import, the saved numbers stay.

## Development

```bash
npm test           # unit tests
npm run typecheck
npm run lint
npm run build:cli  # bundles the CLI to cli/dist/tokai.mjs
```

The site is Next.js, TypeScript and Tailwind. The CLI lives in `cli/` and shares its pricing and data format with the site through `src/lib`.

Contributions are welcome, especially readers for other AI tools. Please check the format against a real log or export first, and add tests with a small made-up sample. Never commit real logs or exports.

## License

[MIT](LICENSE). The bundled Bricolage Grotesque font has its own license, the [SIL Open Font License](assets/fonts/OFL-LICENSE.txt).

TokAi is an independent project, not affiliated with Anthropic, OpenAI or any other AI company.
