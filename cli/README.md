# tokai-cli

**Is your AI plan worth it?** One command counts how you use Claude Code and shows what it would cost at API prices, next to what you pay.

```bash
npx tokai-cli
```

It reads the logs and prompt history Claude Code keeps on your computer, prints a summary and opens your stats at [usetokai.vercel.app](https://usetokai.vercel.app). Needs Node.js 20 or newer.

## Privacy

- It outputs daily numbers, model names and project folder names. Never messages, code or file contents.
- The totals travel in the part of the link after `#`, which browsers don't send to servers. They're saved in your browser only.
- To see exactly what would be passed on, run `npx tokai-cli --json`.

## Options

| Option         | What it does                                            |
| -------------- | ------------------------------------------------------- |
| `--out <file>` | Save the totals as JSON instead of opening the browser  |
| `--json`       | Print the totals as JSON                                |
| `--no-open`    | Print the link instead of opening it                    |
| `--site <url>` | Open a different TokAi site, such as a local copy       |
| `--tz <zone>`  | Time zone for days and hours (default: this computer's) |

Claude Code deletes its detailed logs after 30 days by default. Active days and prompts still go back further, because its prompt history is kept, but tokens and dollars may only cover the last month. Raise `cleanupPeriodDays` in `~/.claude/settings.json` to keep more.

Source and issues: [github.com/sabbirzzaman/tokai](https://github.com/sabbirzzaman/tokai). MIT license.
