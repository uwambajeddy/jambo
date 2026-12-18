// Parsers for the adb output scripts/phone-check.ts reads. Pure functions, tested on Node.

export interface AmStart {
  status: string;
  launchState: string;
  totalTimeMs: number | undefined;
  waitTimeMs: number | undefined;
}

/** `adb shell am start -W …` output. */
export function parseAmStart(output: string): AmStart {
  const field = (name: string) => new RegExp(`^${name}:\\s*(.+)$`, 'm').exec(output)?.[1]?.trim();
  const num = (name: string) => {
    const value = field(name);
    return value === undefined ? undefined : Number(value);
  };
  return {
    status: field('Status') ?? 'unknown',
    launchState: field('LaunchState') ?? 'unknown',
    totalTimeMs: num('TotalTime'),
    waitTimeMs: num('WaitTime'),
  };
}

export interface LogEntry {
  /** Device wall clock, seconds since the epoch. */
  ts: number;
  tag: string;
  message: string;
}

/** `adb logcat -v epoch` lines. Lines in any other shape are skipped. */
export function parseLogcat(text: string): LogEntry[] {
  const entries: LogEntry[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*(\d+\.\d+)\s+\d+\s+\d+\s+[VDIWEF]\s+(.+?)\s*:\s(.*)$/.exec(line);
    if (m?.[1] && m[2] && m[3] !== undefined) {
      entries.push({ ts: Number(m[1]), tag: m[2], message: m[3] });
    }
  }
  return entries;
}

export interface Mark {
  ts: number;
  name: string;
  data: unknown;
}

/** JAMBO_MARK lines from src/services/marks.ts. */
export function findMarks(entries: readonly LogEntry[]): Mark[] {
  const marks: Mark[] = [];
  for (const e of entries) {
    const m = /^JAMBO_MARK (\S+)(?: (.*))?$/.exec(e.message);
    if (!m?.[1]) continue;
    let data: unknown;
    if (m[2] !== undefined) {
      try {
        data = JSON.parse(m[2]);
      } catch {
        data = m[2];
      }
    }
    marks.push({ ts: e.ts, name: m[1], data });
  }
  return marks;
}

/** Joins the numbered parts of the newest complete `tag i/n …` report (marks.ts logReport). */
export function joinReport(entries: readonly LogEntry[], tag: string): unknown {
  let parts: string[] = [];
  let expected = 0;
  let complete: string | undefined;
  for (const e of entries) {
    const m = new RegExp(`^${tag} (\\d+)/(\\d+) (.*)$`).exec(e.message);
    if (!m?.[1] || !m[2] || m[3] === undefined) continue;
    const index = Number(m[1]);
    const total = Number(m[2]);
    if (index === 1) {
      parts = [];
      expected = total;
    }
    if (total !== expected || index !== parts.length + 1) continue;
    parts.push(m[3]);
    if (parts.length === expected) complete = parts.join('');
  }
  return complete === undefined ? undefined : JSON.parse(complete);
}

/** The system's "START u0 {… cmp=<package>/…}" line: when Android began the launch. */
export function activityStart(entries: readonly LogEntry[], pkg: string): number | undefined {
  const hit = entries.find(
    (e) =>
      /^Activity(Task)?Manager$/.test(e.tag) &&
      e.message.includes('START u0') &&
      e.message.includes(`cmp=${pkg}/`),
  );
  return hit?.ts;
}

export interface FrameStats {
  totalFrames: number;
  jankyFrames: number;
  jankyPercent: number;
  p50Ms: number | undefined;
  p90Ms: number | undefined;
  p95Ms: number | undefined;
  p99Ms: number | undefined;
}

/** `adb shell dumpsys gfxinfo <package>` summary (the first, per-app block). */
export function parseGfxinfo(text: string): FrameStats | undefined {
  const total = /Total frames rendered:\s*(\d+)/.exec(text);
  const janky = /Janky frames:\s*(\d+)\s*\(([\d.]+)%\)/.exec(text);
  if (!total?.[1] || !janky?.[1] || !janky[2]) return undefined;
  const pct = (p: number) => {
    const m = new RegExp(`${p}th percentile:\\s*(\\d+)ms`).exec(text);
    return m?.[1] ? Number(m[1]) : undefined;
  };
  return {
    totalFrames: Number(total[1]),
    jankyFrames: Number(janky[1]),
    jankyPercent: Number(janky[2]),
    p50Ms: pct(50),
    p90Ms: pct(90),
    p95Ms: pct(95),
    p99Ms: pct(99),
  };
}

/** Total PSS in kB from `adb shell dumpsys meminfo <package>`. */
export function parseTotalPssKb(text: string): number | undefined {
  const summary = /TOTAL PSS:\s*(\d+)/.exec(text);
  if (summary?.[1]) return Number(summary[1]);
  const row = /^\s*TOTAL\s+(\d+)/m.exec(text);
  return row?.[1] ? Number(row[1]) : undefined;
}
