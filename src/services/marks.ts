// Start-up and benchmark markers for the phone runs (blueprint Section 9: "adb shell am start -W
// plus a marker when Home is interactive"). They go to the device log (logcat tag ReactNativeJS),
// never anywhere else, and only in development and preview builds. They carry timings only.
import { DEV_TOOLS_ENABLED } from './appProfile.ts';

const seen = new Set<string>();

export function mark(name: string, data?: unknown): void {
  if (!DEV_TOOLS_ENABLED) return;
  console.log(`JAMBO_MARK ${name}${data === undefined ? '' : ` ${JSON.stringify(data)}`}`);
}

/** Marks `name` the first time only, for once-per-process events such as Home being ready. */
export function markOnce(name: string, data?: unknown): void {
  if (seen.has(name)) return;
  seen.add(name);
  mark(name, data);
}

/**
 * Logs a long JSON report in numbered parts: logcat cuts lines at about 4 KB.
 * scripts/phoneParse.ts joins the parts again.
 */
export function logReport(tag: string, report: unknown, partSize = 3000): void {
  if (!DEV_TOOLS_ENABLED) return;
  const text = JSON.stringify(report);
  const parts = Math.max(1, Math.ceil(text.length / partSize));
  for (let i = 0; i < parts; i++) {
    console.log(`${tag} ${i + 1}/${parts} ${text.slice(i * partSize, (i + 1) * partSize)}`);
  }
}
