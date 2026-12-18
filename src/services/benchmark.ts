// Runs the M1 benchmarks on the device (blueprint Section 11, "Benchmark screen") and logs the
// report for scripts/phone-check.ts. Development and preview builds only.
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { runPackBenchmarks, type PackBenchResult } from '../core/bench/packBench.ts';
import { summarise, type Summary } from '../core/bench/stats.ts';
import { runWriteBenchmarks, type WriteBench } from '../core/bench/writeBench.ts';
import { deleteExpoDatabase, openExpoDriver } from '../core/db/expoDriver.ts';
import type { AppServices, BootTimings } from './bootstrap.ts';
import { packFileUri } from './expoPackFiles.ts';
import { logReport } from './marks.ts';

/** The pack the desktop search spike used, so phone numbers pair with Section 10's. */
export const BENCH_PACK_ID = 'TSTB';
const SCRATCH = 'bench-scratch.db';

export interface BenchReport {
  readonly kind: 'jambo-benchmark';
  readonly version: 1;
  readonly profile: string;
  /** Model and Android release only; no serial number or other identifier. */
  readonly device: { manufacturer: string; model: string; release: string; apiLevel: number };
  readonly boot: BootTimings;
  readonly packId: string;
  readonly pack: PackBenchResult;
  readonly sha256Ms: Summary;
  readonly writes: readonly WriteBench[];
  readonly totalMs: number;
}

function deviceInfo(): BenchReport['device'] {
  const constants = Platform.constants as unknown as Record<string, unknown>;
  const text = (key: string) => (typeof constants[key] === 'string' ? constants[key] : '');
  return {
    manufacturer: text('Manufacturer'),
    model: text('Model'),
    release: text('Release'),
    apiLevel: typeof Platform.Version === 'number' ? Platform.Version : Number(Platform.Version),
  };
}

/** Lets the screen redraw between steps; the benchmarks themselves are synchronous. */
const yieldToUi = () => new Promise<void>((resolve) => setTimeout(resolve, 16));

export async function runBenchmarks(
  services: AppServices,
  onStep: (label: string) => void,
): Promise<BenchReport> {
  const now = () => performance.now();
  const t0 = now();
  const step = async (label: string) => {
    onStep(label);
    await yieldToUi();
  };

  const installed = services.packs.find((p) => p.result.id === BENCH_PACK_ID);
  if (!installed?.open) throw new Error(`${BENCH_PACK_ID} is not installed`);
  const db = installed.open();
  let pack: PackBenchResult;
  try {
    pack = await runPackBenchmarks(db, now, { onStep: step });
  } finally {
    db.close();
  }

  await step('Pack SHA-256');
  const samples: number[] = [];
  for (let i = 0; i < 3; i++) {
    const t = now();
    await new File(packFileUri(BENCH_PACK_ID)).digest('SHA-256');
    samples.push(now() - t);
  }

  const writes = await runWriteBenchmarks(
    { open: () => openExpoDriver(SCRATCH), remove: () => deleteExpoDatabase(SCRATCH) },
    now,
    { onStep: step },
  );

  const report: BenchReport = {
    kind: 'jambo-benchmark',
    version: 1,
    profile: services.profile,
    device: deviceInfo(),
    boot: services.boot,
    packId: BENCH_PACK_ID,
    pack,
    sha256Ms: summarise(samples),
    writes,
    totalMs: Math.round(now() - t0),
  };
  logReport('JAMBO_BENCH', report);
  return report;
}
