import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import type { Summary } from '../../src/core/bench/stats.ts';
import { DEV_TOOLS_ENABLED } from '../../src/services/appProfile.ts';
import { runBenchmarks, type BenchReport } from '../../src/services/benchmark.ts';
import { useServices } from '../../src/services/ServicesContext.tsx';
import { AppText } from '../../src/ui/components/AppText.tsx';
import { Card } from '../../src/ui/components/Card.tsx';
import { Screen } from '../../src/ui/components/Screen.tsx';
import { useTheme } from '../../src/ui/theme/ThemeProvider.tsx';
import { LAYOUT } from '../../src/ui/theme/tokens.ts';

type RunState =
  | { state: 'idle' }
  | { state: 'running'; step: string }
  | { state: 'done'; report: BenchReport }
  | { state: 'failed'; message: string };

const ms = (s: Summary) => `${s.median} / ${s.p95} ms`;

/**
 * M1 benchmark screen (blueprint Section 11). Hidden: reached from the Home developer card or
 * jambo://dev/benchmark?autorun=1. Production builds show nothing here.
 */
export default function BenchmarkScreen() {
  const { services } = useServices();
  const { surface } = useTheme();
  const { autorun } = useLocalSearchParams<{ autorun?: string }>();
  const [run, setRun] = useState<RunState>({ state: 'idle' });
  const started = useRef(false);

  const start = useCallback(() => {
    if (started.current) return;
    started.current = true;
    setRun({ state: 'running', step: 'Starting' });
    runBenchmarks(services, (step) => setRun({ state: 'running', step }))
      .then(
        (report) => setRun({ state: 'done', report }),
        (error: unknown) => setRun({ state: 'failed', message: String(error) }),
      )
      .finally(() => {
        started.current = false;
      });
  }, [services]);

  useEffect(() => {
    if (DEV_TOOLS_ENABLED && autorun === '1') start();
  }, [autorun, start]);

  if (!DEV_TOOLS_ENABLED) return <Screen title="Not available" />;

  return (
    <Screen title="Benchmarks">
      <AppText colour="textSecondary">
        Synthetic fixture packs only. Times are median / 95th percentile. Development tool: not part
        of the app.
      </AppText>
      <Pressable
        accessibilityRole="button"
        disabled={run.state === 'running'}
        onPress={start}
        style={[styles.button, surface('primary')]}
      >
        <AppText variant="label" colour="onPrimary">
          {run.state === 'running' ? `Running: ${run.step}` : 'Run benchmarks'}
        </AppText>
      </Pressable>
      {run.state === 'failed' ? <AppText colour="error">{run.message}</AppText> : null}
      {run.state === 'done' ? <Results report={run.report} /> : null}
    </Screen>
  );
}

function Results({ report }: { report: BenchReport }) {
  const { boot, pack, writes } = report;
  return (
    <>
      <AppText accessibilityLiveRegion="polite">{`Done in ${report.totalMs} ms.`}</AppText>
      <Card>
        <AppText variant="titleS">Start-up</AppText>
        <AppText variant="bodyS">
          {`user.db ${boot.userDbMs.toFixed(0)} ms; packs ${boot.packsMs.toFixed(0)} ms; total ${boot.totalMs.toFixed(0)} ms`}
        </AppText>
        <AppText variant="bodyS">{`Pack SHA-256: ${ms(report.sha256Ms)}`}</AppText>
        <AppText variant="bodyS">{`Pack quick_check: ${ms(pack.quickCheckMs)}`}</AppText>
      </Card>
      <Card>
        <AppText variant="titleS">{`Chapter load and model (${report.packId})`}</AppText>
        {pack.chapters.map((c) => (
          <AppText key={c.ref} variant="bodyS">
            {`${c.ref}: ${c.verses} verses, ${c.blocks} blocks: ${ms(c.loadMs)}`}
          </AppText>
        ))}
      </Card>
      <Card>
        <AppText variant="titleS">Search: first 50, and count</AppText>
        {pack.searches.map((s) => (
          <AppText key={s.label} variant="bodyS">
            {`${s.label} (${s.total}): ${ms(s.firstPageMs)}; count ${ms(s.countMs)}`}
          </AppText>
        ))}
      </Card>
      <Card>
        <AppText variant="titleS">Saves and deletes</AppText>
        {writes.map((w) => (
          <AppText key={`${w.synchronous}-${w.secureDelete}`} variant="bodyS">
            {`${w.synchronous}, secure delete ${w.secureDelete ? 'on' : 'off'}: save ${ms(w.saveMs)}; delete ${ms(w.deleteMs)}; delete everything ${w.deleteEverythingMs} ms + VACUUM ${w.vacuumMs} ms`}
          </AppText>
        ))}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: LAYOUT.minTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
});
