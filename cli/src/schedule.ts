import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { home } from "./saved";

/**
 * Runs `tokai collect` once a day with the computer's own scheduler: launchd
 * on a Mac, systemd (or cron) on Linux, Task Scheduler on Windows. If the
 * computer is asleep at that time, all but cron catch up afterwards.
 */

export type Job = { node: string; script: string };
const HOUR = 12;

const xml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// --- What each scheduler is given -----------------------------------------

const LABEL = "app.tokai.track";

export const launchdPlist = ({ node, script }: Job) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${xml(node)}</string>
    <string>${xml(script)}</string>
    <string>collect</string>
  </array>
  <key>RunAtLoad</key>
  <true/>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key>
    <integer>${HOUR}</integer>
    <key>Minute</key>
    <integer>0</integer>
  </dict>
  <key>ProcessType</key>
  <string>Background</string>
</dict>
</plist>
`;

/** systemd reads % and $ as its own, and splits on spaces outside quotes. */
const unitArg = (s: string) =>
  `"${s.replace(/[\\"]/g, "\\$&").replace(/%/g, "%%").replace(/\$/g, "$$$$")}"`;

export const systemdService = ({ node, script }: Job) => `[Unit]
Description=TokAi: count today's AI usage

[Service]
Type=oneshot
ExecStart=${unitArg(node)} ${unitArg(script)} collect
Nice=10
`;

export const systemdTimer = () => `[Unit]
Description=TokAi: count AI usage once a day

[Timer]
OnCalendar=*-*-* ${HOUR}:00:00
Persistent=true

[Install]
WantedBy=timers.target
`;

const CRON_MARK = "# tokai track";
const shellArg = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

/** The crontab with our line in it, or without it when there's no job. */
export function crontabWith(current: string, job: Job | null): string {
  const kept = current.split("\n").filter((l) => !l.endsWith(CRON_MARK));
  while (kept.length && !kept[kept.length - 1].trim()) kept.pop();
  if (job) {
    // In a crontab, % means a new line unless it's escaped.
    const command = `${shellArg(job.node)} ${shellArg(job.script)} collect`.replace(/%/g, "\\%");
    kept.push(`0 ${HOUR} * * * ${command} >/dev/null 2>&1 ${CRON_MARK}`);
  }
  return kept.length ? kept.join("\n") + "\n" : "";
}

const TASK = "TokAi";

/** `conhost --headless` keeps a console window from flashing up every day. */
export const windowsTask = ({ node, script }: Job) => `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>Counts your AI usage once a day. Remove it with: npx tokai-cli untrack</Description>
  </RegistrationInfo>
  <Triggers>
    <CalendarTrigger>
      <StartBoundary>2026-01-01T${HOUR}:00:00</StartBoundary>
      <ScheduleByDay>
        <DaysInterval>1</DaysInterval>
      </ScheduleByDay>
    </CalendarTrigger>
  </Triggers>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>true</StartWhenAvailable>
    <ExecutionTimeLimit>PT30M</ExecutionTimeLimit>
  </Settings>
  <Actions>
    <Exec>
      <Command>conhost.exe</Command>
      <Arguments>${xml(`--headless "${node}" "${script}" collect`)}</Arguments>
    </Exec>
  </Actions>
</Task>
`;

// --- Turning it on and off ------------------------------------------------

function run(command: string, args: string[], input?: string) {
  const r = spawnSync(command, args, { encoding: "utf8", input, windowsHide: true });
  const text = `${r.stderr ?? ""}${r.error?.message ?? ""}`.trim();
  return { ok: r.status === 0, out: r.stdout ?? "", why: text || `${command} failed` };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Scheduler = {
  /** Turns the daily run on. Throws with a reason if it can't. */
  install(job: Job): Promise<void>;
  remove(): void;
  installed(): boolean;
  /** Starts a run now, the way the scheduler does. False if it can't. */
  start(): boolean;
};

const plistPath = () => path.join(os.homedir(), "Library", "LaunchAgents", `${LABEL}.plist`);
const guiDomain = () => `gui/${process.getuid?.() ?? 0}`;

const launchd: Scheduler = {
  async install(job) {
    launchd.remove();
    fs.mkdirSync(path.dirname(plistPath()), { recursive: true });
    fs.writeFileSync(plistPath(), launchdPlist(job));
    // Right after a removal launchd can need a moment before it accepts the job.
    let result = { ok: false, out: "", why: "" };
    for (let tries = 0; tries < 5 && !result.ok; tries++) {
      if (tries) await wait(500);
      result = run("launchctl", ["bootstrap", guiDomain(), plistPath()]);
    }
    if (!result.ok) {
      fs.rmSync(plistPath(), { force: true });
      throw new Error(result.why);
    }
  },
  remove() {
    run("launchctl", ["bootout", `${guiDomain()}/${LABEL}`]);
    fs.rmSync(plistPath(), { force: true });
  },
  installed: () =>
    fs.existsSync(plistPath()) && run("launchctl", ["print", `${guiDomain()}/${LABEL}`]).ok,
  start: () => true, // RunAtLoad: installing it already did.
};

const unitPath = (kind: "service" | "timer") => {
  const config = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
  return path.join(config, "systemd", "user", `tokai.${kind}`);
};

const systemd: Scheduler = {
  async install(job) {
    fs.mkdirSync(path.dirname(unitPath("timer")), { recursive: true });
    fs.writeFileSync(unitPath("service"), systemdService(job));
    fs.writeFileSync(unitPath("timer"), systemdTimer());
    run("systemctl", ["--user", "daemon-reload"]);
    const on = run("systemctl", ["--user", "enable", "--now", "tokai.timer"]);
    if (!on.ok) {
      systemd.remove();
      throw new Error(on.why);
    }
  },
  remove() {
    if (!fs.existsSync(unitPath("timer"))) return;
    run("systemctl", ["--user", "disable", "--now", "tokai.timer"]);
    fs.rmSync(unitPath("service"), { force: true });
    fs.rmSync(unitPath("timer"), { force: true });
    run("systemctl", ["--user", "daemon-reload"]);
  },
  installed: () =>
    fs.existsSync(unitPath("timer")) && run("systemctl", ["--user", "is-active", "tokai.timer"]).ok,
  start: () => run("systemctl", ["--user", "start", "--no-block", "tokai.service"]).ok,
};

const cron: Scheduler = {
  async install(job) {
    const result = run("crontab", ["-"], crontabWith(run("crontab", ["-l"]).out, job));
    if (!result.ok) throw new Error(`it needs systemd or cron (${result.why})`);
  },
  remove() {
    const { ok, out } = run("crontab", ["-l"]);
    if (ok && out.includes(CRON_MARK)) run("crontab", ["-"], crontabWith(out, null));
  },
  installed: () => run("crontab", ["-l"]).out.includes(CRON_MARK),
  start: () => false,
};

const windows: Scheduler = {
  async install(job) {
    const file = path.join(home(), "task.xml");
    fs.writeFileSync(file, `\ufeff${windowsTask(job)}`, "utf16le");
    const result = run("schtasks", ["/Create", "/F", "/TN", TASK, "/XML", file]);
    fs.rmSync(file, { force: true });
    if (!result.ok) throw new Error(result.why);
  },
  remove() {
    run("schtasks", ["/Delete", "/F", "/TN", TASK]);
  },
  installed: () => run("schtasks", ["/Query", "/TN", TASK]).ok,
  start: () => run("schtasks", ["/Run", "/TN", TASK]).ok,
};

/** On Linux: systemd where the user has a running session of it, or else cron. */
const hasSystemd = () => run("systemctl", ["--user", "show-environment"]).ok;

export function scheduler(): Scheduler {
  if (process.platform === "darwin") return launchd;
  if (process.platform === "win32") return windows;
  // A computer can switch between the two, so turning it off clears both.
  const remove = () => {
    systemd.remove();
    cron.remove();
  };
  return { ...(hasSystemd() ? systemd : cron), remove };
}
