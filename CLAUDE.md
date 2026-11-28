# Tally — AI usage & productivity stats

> Working name: **Tally** (placeholder, may change). Owner: Sabbir.
> This file is the project brief for Claude Code. Read it before planning or writing code.

## 1. What we're building

A public web app where anyone can see **how they actually work with AI**, with clear **weekly, monthly and yearly** stats across all the AI tools they use (ChatGPT, Claude, Gemini, Claude Code, Codex CLI, Gemini CLI, Cursor, GitHub Copilot).

No AI company exposes a "usage by email" API, so **users bring their own data**. Tally turns each tool's data into one shared format and shows stats on top of it.

### Core promise

- **Your chats never leave your browser.** Raw exports are parsed client-side. We never upload or store message content.
- **Honest numbers.** Every stat says whether it is **exact** or **estimated**.
- **Shareable.** A "Wrapped"-style share card is the growth engine.

## 2. User flow (3 steps)

1. **Choose your AI.** The landing page lists AIs in two groups:
   - **Chat apps** (ChatGPT, Claude, Gemini): connect with an official **data export file**.
   - **Coding tools** (Claude Code, Codex CLI, Gemini CLI, Cursor, Copilot): connect with a **copy-paste prompt**.
2. **Connect your history.**
   - _Export flow:_ step-by-step instructions to download the export, then a drop zone (accepts the `.zip` or the JSON inside). The file is parsed in the browser and a quick summary is shown (chats found, prompts, history span).
   - _Prompt flow:_ the user copies a prompt into their coding agent. The agent reads its own local logs and replies with **one JSON block of aggregated numbers only** (no message text, code or file contents). The user pastes it back, we validate it, then show a summary.
3. **See your stats.** A dashboard with a Week / Month / Year toggle, plus a share card.

Users can add more AIs later ("+ Add AI"). Re-importing must **never double-count** (dedupe by stable keys).

### Why the hybrid flow

Chat apps **cannot** count their own past conversations or tokens. A prompt there would produce made-up numbers, so chat apps use export files. Coding agents **can** read local log files, so for them a prompt produces exact stats.

## 3. Data sources

| AI                 | Method                                                                     | Accuracy         | Notes                                                                                                                                                                                                     |
| ------------------ | -------------------------------------------------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ChatGPT            | Settings → Data controls → Export data (zip with `conversations.json`)     | Tokens estimated | Has messages + timestamps, no token counts                                                                                                                                                                |
| Claude (claude.ai) | Settings → Privacy → Export data (zip with `conversations.json`)           | Tokens estimated | Same: text + timestamps only                                                                                                                                                                              |
| Gemini             | Google Takeout → Gemini Apps activity                                      | Tokens estimated | Format needs verification                                                                                                                                                                                 |
| Claude Code        | Prompt → agent reads `~/.claude/projects/**/*.jsonl`                       | **Exact**        | Assistant lines have `message.usage` (input, output, cache_creation, cache_read), `message.model`, `timestamp`, `sessionId`, `cwd`. Dedupe by `message.id` + `requestId` (streamed replies repeat lines). |
| Codex CLI          | Prompt → agent reads its local session logs (believed `~/.codex/sessions`) | Exact (verify)   | **Verify path and format**                                                                                                                                                                                |
| Gemini CLI         | Prompt → agent reads its local logs (believed under `~/.gemini`)           | Exact (verify)   | **Verify path and format**                                                                                                                                                                                |
| Cursor             | Prompt → agent reads Cursor's local data                                   | Exact (verify)   | **Verify what's stored locally**                                                                                                                                                                          |
| GitHub Copilot     | Prompt → agent reads VS Code's local data                                  | Partial          | May have no token counts. **Verify.**                                                                                                                                                                     |

**Rule:** before implementing any parser, verify the current real-world format with a real sample. Export formats change. Keep each parser isolated and versioned so it's easy to fix.

Token estimate for text-only sources: `ceil(chars / 4)`. Label these as estimates in the UI. Real usage is higher because each turn re-sends the conversation context.

## 4. Shared data format

Every parser outputs the same record shape. All charts work from this alone.

```ts
type UsageRecord = {
  key: string; // stable unique id, used for dedupe across re-imports
  ts: number; // epoch ms
  tool:
    "chatgpt" | "claude" | "gemini" | "claude-code" | "codex" | "gemini-cli" | "cursor" | "copilot";
  kind: "prompt" | "response";
  model?: string;
  session: string; // conversation / session id
  project?: string; // folder name (coding tools) or chat title (chat apps)
  tokens: { input: number; output: number; cacheWrite: number; cacheRead: number };
  exact: boolean; // false = estimated from text length
  category?: "coding" | "writing" | "research" | "learning" | "other"; // optional, see open questions
};
```

The coding-agent prompt returns pre-aggregated daily data (no per-message records):

```json
{
  "tally": 1,
  "tool": "claude-code",
  "days": [
    {
      "d": "YYYY-MM-DD",
      "prompts": 0,
      "sessions": 0,
      "in": 0,
      "out": 0,
      "cache": 0,
      "models": {},
      "projects": {}
    }
  ]
}
```

Validate it strictly with a schema (zod) and **reject any field that looks like content**. Daily aggregates must dedupe by `tool + date` (a re-import replaces that day and doesn't add to it).

## 5. Stats to show

Tokens measure volume, not productivity. Lead with activity metrics:

- **Active days** (X of Y in the period) as the headline, with the change vs the previous period
- Prompts sent, sessions, prompts per session
- Tokens (with the % that's exact), split by input / output / cache
- Current streak and longest streak
- Prompts per day (or per month in Year view), stacked by AI
- Which AI you used (share %)
- What you used it for (categories, if enabled)
- When you work (prompts per hour of day, peak hour)
- Top projects / chats
- Plain-language insights ("Your sessions got shorter: 6.1 prompts per session, down from 8.4", "Fridays are your quiet day")
- Weekly / monthly / yearly toggle across everything

Time zone: compute in the user's local time zone.

## 6. Screens (design exists)

Design canvas: https://claude.ai/artifact/Em7opDdX4t1pkWZWdKzTsK

1. **Choose your AI**: hero ("How do you actually work with AI?"), 3-step indicator, chat-app cards, coding-tool cards, each with an Exact / Estimated badge, and a privacy band.
   2a. **Connect a chat app**: export steps (left), drop zone → loaded summary state (right), an estimated-tokens notice.
   2b. **Connect a coding agent**: tool switcher chips, a dark prompt box with Copy, a numbers-only reassurance, paste textarea → validated summary.
2. **Dashboard**: connected-AI chips + Add AI, period toggle, blue headline card (active days + insight), 4 stat tiles, stacked bar chart, AI split, use categories, hours strip, top projects table, "Worth noticing" insights panel.
3. **Share card**: 1080×1350 "My month with AI" image (active days, prompts, streak, tokens, peak hour, AI split, "Mostly used for…").

### Visual system

- Fonts: **Space Grotesk** (headings, numbers), **Inter** (body)
- Ink `#121212`, white `#FFFFFF`, panel ground `#F4F4F2`, soft fill `#F1F1EF`, border `#E2E2DF`, muted text `#5A5A5A`
- Primary blue `#2B50E8`, accent orange `#F26A1B`, neutral series grey `#9AA0A6`
- AI series colors: Claude Code = blue, ChatGPT = orange, Gemini = grey (extend with distinct lightness, never by hue alone)
- Pill buttons (999px radius), 18–22px card radius, 44px minimum touch targets
- Logo: three small vertical bars (blue, ink, orange) + lowercase "tally"
- AI brands are shown as initials, **not logos** (avoid trademark issues)
- Must work at phone width; every chart needs accessible labels

## 7. Tech stack

Choose what's best for the product, not what's quickest.

- **Next.js (App Router) + TypeScript + Tailwind CSS**, with shadcn/ui primitives where useful
- **Parsing in Web Workers**, so large exports (hundreds of MB) don't freeze the UI. Stream or chunk the JSON. Use JSZip (or fflate) for zips.
- **zod** for validating pasted agent JSON and parser output
- Local persistence (v1): **IndexedDB** (e.g. Dexie) holding only aggregated records
- Charts: lightweight and accessible (Recharts or visx, or hand-rolled SVG/HTML bars as in the design)
- Share card: server-side image generation (`@vercel/og` / Satori) from aggregate numbers only
- Later (v2): Supabase (Postgres + Auth) storing **only daily totals**
- Deploy: Vercel

## 8. Privacy rules (non-negotiable)

- Raw files and message text never leave the browser. No analytics event may contain content, titles or file names.
- Only aggregates are persisted, and in v2 only aggregates go to the server.
- Show the user what is stored, and give them a "Delete all my data" action.
- The coding-agent prompt must explicitly forbid message text, code and file contents in its output, and the paste validator must reject anything beyond the schema.
- No dark patterns around sharing. Share cards contain only numbers the user has seen.

## 9. Roadmap

- **v1 (MVP):** no login. Landing + connect flows + dashboard + share card. Parsers: ChatGPT export, Claude export, Claude Code prompt. Data kept in IndexedDB.
- **v1.1:** Gemini (Takeout), Codex CLI, Gemini CLI, Cursor, Copilot, once each format is verified.
- **v2:** optional accounts storing daily totals: history across devices, year-over-year comparison, public profile/share links.
- **v3:** a small CLI (`npx tally`) that auto-syncs coding-tool logs, team dashboards, and API usage connections (OpenAI / Anthropic admin usage APIs). A possible paid tier.

## 10. Open questions (ask Sabbir before deciding)

1. Accounts in v1, or stay login-free until v2?
2. **Use categories** (Coding / Writing / Research…): they need AI classification of conversation titles or text. Running that client-side, or sending titles to a model, changes the privacy story and adds cost. Include in v1 or not?
3. Final product name and domain.
4. Monetization (free + paid sync/teams?).

## 11. Working agreements for Claude Code

- Verify every export and log format against a real sample before writing its parser. Ask for a sample if none is available. Never guess field names.
- Each parser is a pure function `(input) => UsageRecord[]` with unit tests using small anonymized fixtures.
- Keep the UI faithful to the design canvas and visual system above.
- Mark sample/demo data clearly in the UI.
- Prefer small, reviewable commits. Don't commit real user exports or anything with personal content.
