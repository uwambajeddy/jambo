// M2b phone check (blueprint Section 13): on one connected phone, install the preview APK,
// time first launch (both fixture packs copied and verified, NFR-004), time 20 cold starts to
// an interactive Home (NFR-001, D-8), run the M1 benchmark screen, and count janky frames on
// the clay check in each shadow tier (D-5). Then uninstall the app.
//
// It changes no phone setting. It records the phone's maker, model and Android version only:
// no serial number or other identifier goes into the results. Screenshots stay on this computer
// (docs/device-results/screens/ is not committed) until someone has looked at them.
//
//   node scripts/phone-check.ts --serial <adb serial> --slot <1-5 | extra> [--apk <path>]
//        [--cold-starts 20] [--keep] [--only clay]
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { summarise } from '../src/core/bench/stats.ts';
import {
  activityStart,
  findMarks,
  joinReport,
  parseAmStart,
  parseGfxinfo,
  parseLogcat,
  parseTotalPssKb,
  type FrameStats,
  type LogEntry,
  type Mark,
} from './phoneParse.ts';
import { androidSdk, argValue, root } from './proc.ts';

const PKG = 'com.example.jambo.dev';
const ACTIVITY = `${PKG}/.MainActivity`;

const serial = argValue('serial');
const slot = argValue('slot');
const apk = path.resolve(
  argValue('apk') ?? path.join(root, 'build', 'phone', 'jambo-preview-arm64-v8a.apk'),
);
const coldStarts = Number(argValue('cold-starts') ?? 20);
const keep = process.argv.includes('--keep');
/** `--only clay` re-runs the D-5 clay check on the app already installed, nothing else. */
const only = argValue('only');

if (!serial || !slot) {
  console.error('Usage: node scripts/phone-check.ts --serial <adb serial> --slot <1-5 | extra>');
  console.error('The serial is required so the script never picks a phone by itself.');
  process.exit(1);
}
if (!fs.existsSync(apk)) {
  console.error(`No APK at ${apk}. Build it with: npm run phone:build`);
  process.exit(1);
}

const adbPath = path.join(
  androidSdk(),
  'platform-tools',
  process.platform === 'win32' ? 'adb.exe' : 'adb',
);

function adb(args: string[], options: { binary?: boolean; allowFail?: boolean } = {}): string {
  const result = spawnSync(adbPath, ['-s', serial as string, ...args], {
    encoding: options.binary ? 'buffer' : 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status !== 0 && !options.allowFail) {
    throw new Error(`adb ${args.join(' ')} failed: ${String(result.stderr)}`);
  }
  return options.binary ? '' : String(result.stdout);
}

const shell = (command: string, allowFail = false) => adb(['shell', command], { allowFail }).trim();
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const prop = (name: string) => shell(`getprop ${name}`);
const deviceEpoch = () => Number(shell('date +%s'));

function logSince(epoch: number): LogEntry[] {
  const text = adb(
    [
      'logcat',
      '-d',
      '-v',
      'epoch',
      '-t',
      `${epoch}.000`,
      '-s',
      'ReactNativeJS:V',
      'ActivityTaskManager:I',
      'ActivityManager:I',
    ],
    { allowFail: true },
  );
  return parseLogcat(text).filter((e) => e.ts >= epoch);
}

async function waitForMark(epoch: number, name: string, timeoutMs: number) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const entries = logSince(epoch);
    const marks = findMarks(entries);
    const hit = marks.find((m) => m.name === name);
    if (hit) return { entries, marks, hit };
    await sleep(500);
  }
  throw new Error(`no ${name} marker within ${timeoutMs / 1000} s`);
}

function screenshot(file: string): void {
  const result = spawnSync(adbPath, ['-s', serial as string, 'exec-out', 'screencap', '-p'], {
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status === 0 && result.stdout.length > 0) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, result.stdout);
  }
}

const installed = () =>
  shell(`pm list packages ${PKG}`, true)
    .split('\n')
    .some((l) => l.trim() === `package:${PKG}`);

interface Launch {
  launch: ReturnType<typeof parseAmStart>;
  startToHomeReadyMs: number | undefined;
  jsStartToHomeReadyMs: number | undefined;
  boot: unknown;
}

async function launchToHome(timeoutMs: number): Promise<Launch> {
  keepAwake();
  const epoch = deviceEpoch();
  const launch = parseAmStart(shell(`am start -W -n ${ACTIVITY}`));
  const { entries, marks, hit } = await waitForMark(epoch, 'home-ready', timeoutMs);
  const start = activityStart(entries, PKG);
  const jsStart = marks.find((m: Mark) => m.name === 'js-start');
  return {
    launch,
    startToHomeReadyMs: start === undefined ? undefined : Math.round((hit.ts - start) * 1000),
    jsStartToHomeReadyMs: jsStart ? Math.round((hit.ts - jsStart.ts) * 1000) : undefined,
    boot: marks.find((m) => m.name === 'boot')?.data,
  };
}

/**
 * Wakes the screen if it went off, and counts as activity so it stays on. An input event, not a
 * setting: the phone's own screen timeout is left as it is.
 */
function keepAwake(): void {
  shell('input keyevent KEYCODE_WAKEUP', true);
}

/** True when Jambo is the focused window, so swipes cannot land in another app. */
function jamboInFront(): boolean {
  const focus = shell('dumpsys window', true)
    .split('\n')
    .filter((l) => /mCurrentFocus|mFocusedApp/.test(l))
    .join('\n');
  return focus.includes(PKG);
}

/**
 * True during a phone call. The grep runs on the phone, so only the call-state lines (numbers)
 * leave it: never a caller's number or anything else from the telephony log.
 */
function inCall(): boolean {
  const lines = shell('dumpsys telephony.registry | grep -o "mCallState=[0-9]"', true);
  return /mCallState=[12]/.test(lines);
}

/** Why input must not be sent now, or undefined when it is safe to swipe on Jambo. */
function notSafeToSwipe(): string | undefined {
  if (inCall()) return 'a phone call was active';
  if (!jamboInFront()) return 'Jambo was not in front';
  return undefined;
}

type ClayResult = (FrameStats & { suspect?: string }) | { skipped: string };

/** D-5: scrolls the clay check in each tier and reads the frame statistics. */
async function runClay(screen: string, shots: string): Promise<Record<string, ClayResult>> {
  const [w = '1080', h = '2340'] = screen.split('x');
  const x = Math.round(Number(w) / 2);
  const low = Math.round(Number(h) * 0.75);
  const high = Math.round(Number(h) * 0.3);
  const clay: Record<string, ClayResult> = {};
  for (const tier of ['full', 'light', 'flat']) {
    await openLink(`jambo://dev/clay?tier=${tier}`);
    screenshot(`${shots}-clay-${tier}.png`);
    let stopped = notSafeToSwipe();
    if (stopped === undefined) {
      shell(`dumpsys gfxinfo ${PKG} reset`);
      for (let i = 0; i < 12 && stopped === undefined; i++) {
        const [from, to] = i < 6 ? [low, high] : [high, low];
        shell(`input swipe ${x} ${from} ${x} ${to} 250`);
        await sleep(400);
        stopped = notSafeToSwipe();
      }
    }
    const stats = stopped === undefined ? parseGfxinfo(shell(`dumpsys gfxinfo ${PKG}`)) : undefined;
    if (stopped !== undefined || stats === undefined) {
      const reason = stopped ?? 'no frame data';
      console.warn(`Clay ${tier}: stopped, ${reason}`);
      clay[tier] = { skipped: reason };
    } else {
      // Twelve swipes render several hundred frames; far fewer means the list hardly moved.
      clay[tier] =
        stats.totalFrames < 300 ? { ...stats, suspect: 'fewer than 300 frames rendered' } : stats;
    }
  }
  return clay;
}

function clayLine(tier: string, r: ClayResult | undefined): string {
  if (r === undefined) return `Clay ${tier}: not run`;
  if ('skipped' in r) return `Clay ${tier}: skipped (${r.skipped})`;
  return `Clay ${tier}: ${r.jankyFrames}/${r.totalFrames} janky (${r.jankyPercent}%), p50 ${r.p50Ms} ms, p90 ${r.p90Ms} ms${r.suspect ? ` [suspect: ${r.suspect}]` : ''}`;
}

async function openLink(uri: string): Promise<void> {
  keepAwake();
  shell(`am start -W -a android.intent.action.VIEW -d "${uri}" ${PKG}`);
  await sleep(1500);
}

async function main() {
  if (adb(['get-state'], { allowFail: true }).trim() !== 'device') {
    throw new Error(`phone ${serial} is not connected, or USB debugging is not allowed on it`);
  }
  const abis = prop('ro.product.cpu.abilist').split(',');
  const apkAbi = /jambo-preview-(.+)\.apk$/.exec(apk)?.[1];
  if (apkAbi && !abis.includes(apkAbi)) {
    throw new Error(`this phone runs ${abis.join(', ')}; build with --abi ${abis[0]}`);
  }
  const memTotalKb = Number(/MemTotal:\s*(\d+)/.exec(shell('cat /proc/meminfo'))?.[1] ?? 0);
  const device = {
    manufacturer: prop('ro.product.manufacturer'),
    model: prop('ro.product.model'),
    android: prop('ro.build.version.release'),
    apiLevel: Number(prop('ro.build.version.sdk')),
    abis,
    ramGb: Math.round((memTotalKb / 1024 / 1024) * 10) / 10,
    screen: shell('wm size').replace(/^Physical size:\s*/, ''),
  };
  const date = new Date().toISOString().slice(0, 10);
  const stem = `${date}-phone${slot}-${`${device.manufacturer}-${device.model}`.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const screens = path.join(root, 'docs', 'device-results', 'screens');
  console.log(
    `Phone ${slot}: ${device.manufacturer} ${device.model}, Android ${device.android} (API ${device.apiLevel}), ${device.ramGb} GB`,
  );

  if (only === 'clay') {
    if (!installed()) throw new Error('Jambo is not installed: run the full check first');
    if (inCall()) throw new Error('a phone call is active: run the clay check after it');
    console.log('Clay check (D-5) only…');
    const clay = await runClay(device.screen, path.join(screens, `${stem}-rerun`));
    const out = path.join(root, 'docs', 'device-results', `${stem}-clay.json`);
    const result = {
      kind: 'jambo-clay-check',
      version: 1,
      date,
      slot,
      evidence: 'physical phone',
      device,
      clay,
    };
    fs.writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`);
    console.log(`Results: ${path.relative(root, out)}`);
    for (const [tier, r] of Object.entries(clay)) console.log(clayLine(tier, r));
    return;
  }
  if (only !== undefined) throw new Error('--only accepts clay');

  // Fresh install, so the first launch really is the first.
  if (installed()) adb(['uninstall', PKG]);
  const t0 = Date.now();
  adb(['install', apk]);
  const installMs = Date.now() - t0;

  console.log('First launch…');
  const firstLaunch = await launchToHome(120_000);
  await sleep(1000);
  if (!jamboInFront()) {
    throw new Error(
      'Jambo is not on screen: unlock the phone, keep it on, and run the check again',
    );
  }
  screenshot(path.join(screens, `${stem}-first-launch.png`));

  console.log(`${coldStarts} cold starts…`);
  const cold: Launch[] = [];
  for (let i = 0; i < coldStarts; i++) {
    shell(`am force-stop ${PKG}`);
    await sleep(1500);
    cold.push(await launchToHome(60_000));
  }

  console.log('Benchmark screen…');
  const benchEpoch = deviceEpoch();
  await openLink('jambo://dev/benchmark?autorun=1');
  const deadline = Date.now() + 15 * 60_000;
  let benchmark: unknown;
  while (benchmark === undefined && Date.now() < deadline) {
    await sleep(3000);
    keepAwake();
    benchmark = joinReport(logSince(benchEpoch), 'JAMBO_BENCH');
  }
  if (benchmark === undefined)
    throw new Error('the benchmark report did not arrive within 15 minutes');
  screenshot(path.join(screens, `${stem}-benchmark.png`));
  const memoryPssKb = parseTotalPssKb(shell(`dumpsys meminfo ${PKG}`));

  console.log('Clay check (D-5)…');
  const clay = await runClay(device.screen, path.join(screens, stem));

  if (!keep) adb(['uninstall', PKG]);

  const apkBytes = fs.readFileSync(apk);
  const git = spawnSync('git', ['rev-parse', '--short', 'HEAD'], {
    cwd: root,
    encoding: 'utf8',
  }).stdout.trim();
  const dirty =
    spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).stdout.trim() !==
    '';
  const pick = (runs: Launch[], key: 'startToHomeReadyMs' | 'jsStartToHomeReadyMs') =>
    summarise(runs.map((r) => r[key]).filter((v): v is number => v !== undefined));
  const results = {
    kind: 'jambo-phone-check',
    version: 1,
    date,
    slot,
    evidence: 'physical phone',
    device,
    build: {
      profile: 'preview (release mode, synthetic fixture packs)',
      apk: path.basename(apk),
      apkBytes: apkBytes.length,
      apkSha256: createHash('sha256').update(apkBytes).digest('hex'),
      commit: dirty ? `${git} with uncommitted changes` : git,
    },
    installMs,
    firstLaunch,
    coldStarts: {
      runs: cold.length,
      amStartTotalTimeMs: summarise(
        cold.map((c) => c.launch.totalTimeMs).filter((v): v is number => v !== undefined),
      ),
      startToHomeReadyMs: pick(cold, 'startToHomeReadyMs'),
      jsStartToHomeReadyMs: pick(cold, 'jsStartToHomeReadyMs'),
      launchStates: [...new Set(cold.map((c) => c.launch.launchState))],
    },
    benchmark,
    memoryPssKbAfterBenchmark: memoryPssKb,
    clay,
    uninstalled: !keep,
  };

  const out = path.join(root, 'docs', 'device-results', `${stem}.json`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${JSON.stringify(results, null, 2)}\n`);
  console.log(`Results: ${path.relative(root, out)}`);
  console.log(
    `First launch to Home: ${firstLaunch.startToHomeReadyMs} ms (am start TotalTime ${firstLaunch.launch.totalTimeMs} ms)`,
  );
  console.log(
    `Cold start to Home: median ${results.coldStarts.startToHomeReadyMs.median} ms, p95 ${results.coldStarts.startToHomeReadyMs.p95} ms`,
  );
  for (const [tier, r] of Object.entries(clay)) console.log(clayLine(tier, r));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  console.error(
    keep ? '' : `The app may still be installed; remove it with: adb -s ${serial} uninstall ${PKG}`,
  );
  process.exit(1);
});
