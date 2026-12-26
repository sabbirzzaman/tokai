# tokai-cli

**Is your AI plan worth it?** One command counts how you use Claude Code and shows what it would cost at API prices, next to what you pay.

```bash
npx tokai-cli
```

It reads the logs and prompt history Claude Code keeps on your computer, prints a summary and opens your stats at [usetokai.vercel.app](https://usetokai.vercel.app). Needs Node.js 20 or newer.

## Count every day

Claude Code deletes its detailed logs after 30 days by default, and the token counts go with them. To keep them, let TokAi count once a day in the background:

```bash
npx tokai-cli track
```

| Command   | What it does                                                                |
| --------- | --------------------------------------------------------------------------- |
| `track`   | Turns on the daily count. To update it: `npx tokai-cli@latest track`        |
| `status`  | Shows whether it works and what's saved                                     |
| `untrack` | Turns it off and keeps the saved totals. Add `--delete` to delete those too |

It uses your computer's own scheduler (launchd, systemd or cron, or Task Scheduler) and saves daily totals in `~/.tokai`. Nothing is uploaded unless you log in, and it never updates itself.

## See it on your phone too

```bash
npx tokai-cli login
```

This connects the computer to a free TokAi account. You log in with GitHub and approve it in your browser. It then turns on the daily count and sends the daily totals to your account, so every device you log in on shows the same stats. Several computers are added together.

You can leave folder names out. `npx tokai-cli logout` disconnects the computer, and your [account page](https://usetokai.vercel.app/account) shows and deletes what was sent.

## Privacy

- It outputs daily numbers, model names and project folder names. Never messages, code or file contents.
- The totals travel in the part of the link after `#`, which browsers don't send to servers. They're saved in your browser only.
- Only after `npx tokai-cli login` are daily totals uploaded, to your own account. [Everything we keep](https://usetokai.vercel.app/privacy).
- To see exactly what would be passed on, run `npx tokai-cli --json`.

## Options

| Option         | What it does                                            |
| -------------- | ------------------------------------------------------- |
| `--out <file>` | Save the totals as JSON instead of opening the browser  |
| `--json`       | Print the totals as JSON                                |
| `--no-open`    | Print the link instead of opening it                    |
| `--site <url>` | Open a different TokAi site, such as a local copy       |
| `--tz <zone>`  | Time zone for days and hours (default: this computer's) |

Claude Code deletes its detailed logs after 30 days by default. Active days and prompts still go back further, because its prompt history is kept, but tokens and dollars may only cover the last month. Run `npx tokai-cli track` to keep them from now on.

Source and issues: [github.com/sabbirzzaman/tokai](https://github.com/sabbirzzaman/tokai). MIT license.
