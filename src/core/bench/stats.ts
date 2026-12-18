/** Median, 95th percentile and maximum of repeated timings, as Section 10 reports them. */
export interface Summary {
  readonly n: number;
  readonly median: number;
  readonly p95: number;
  readonly max: number;
}

const round = (ms: number) => Math.round(ms * 100) / 100;

/** Nearest-rank percentiles over the samples, rounded to 0.01 ms. */
export function summarise(samples: readonly number[]): Summary {
  if (samples.length === 0) return { n: 0, median: 0, p95: 0, max: 0 };
  const sorted = [...samples].sort((a, b) => a - b);
  const rank = (p: number) =>
    sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)] ?? 0;
  return {
    n: sorted.length,
    median: round(rank(0.5)),
    p95: round(rank(0.95)),
    max: round(sorted[sorted.length - 1] ?? 0),
  };
}

/** Times `fn` `runs` times after `warmup` untimed runs. */
export function timeRuns(fn: () => unknown, runs: number, now: () => number, warmup = 3): Summary {
  for (let i = 0; i < warmup; i++) fn();
  const samples: number[] = [];
  for (let i = 0; i < runs; i++) {
    const t0 = now();
    fn();
    samples.push(now() - t0);
  }
  return summarise(samples);
}
