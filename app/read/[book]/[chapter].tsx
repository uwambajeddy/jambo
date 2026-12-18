import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import { CANON, bookOrd } from '../../../src/core/bible/canon.ts';
import { loadChapter } from '../../../src/core/packs/packQueries.ts';
import { useServices } from '../../../src/services/ServicesContext.tsx';
import { AppText } from '../../../src/ui/components/AppText.tsx';
import { Card } from '../../../src/ui/components/Card.tsx';
import { Screen } from '../../../src/ui/components/Screen.tsx';

type Outcome =
  | { ok: true; title: string; verses: number; blocks: Record<string, number> }
  | { ok: false; message: string };

/**
 * Reader route, placeholder only (Gate 1). It proves that `jambo://read/GEN/1` resolves and that
 * the chapter model builds from the installed fixture pack. It does not draw the text.
 */
export default function ReaderPlaceholder() {
  const { book, chapter } = useLocalSearchParams<'/read/[book]/[chapter]'>();
  const { services } = useServices();

  const outcome = useMemo<Outcome>(() => {
    const usfm = book.toUpperCase();
    const ord = CANON.some((b) => b.usfm === usfm) ? bookOrd(usfm) : 0;
    const number = Number(chapter);
    if (!ord || !Number.isInteger(number))
      return { ok: false, message: `No such chapter: ${book} ${chapter}` };
    if (!services.openPack) return { ok: false, message: 'No content pack is installed.' };
    const db = services.openPack();
    try {
      const data = loadChapter(db, ord, number);
      if (!data) return { ok: false, message: `The pack has no ${usfm} ${number}.` };
      const blocks: Record<string, number> = {};
      for (const block of data.blocks) blocks[block.kind] = (blocks[block.kind] ?? 0) + 1;
      return {
        ok: true,
        title: `${CANON[ord - 1]?.name ?? usfm} ${number}`,
        verses: data.verses.length,
        blocks,
      };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    } finally {
      db.close();
    }
  }, [book, chapter, services]);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Screen title={outcome.ok ? outcome.title : 'Reader'}>
        <Card>
          <AppText variant="titleS">Placeholder: the reader waits for Gate 1</AppText>
          {outcome.ok ? (
            <AppText colour="textSecondary">
              {`Chapter model built from the fixture pack: ${outcome.verses} verses; blocks: ${Object.entries(
                outcome.blocks,
              )
                .map(([kind, n]) => `${kind} ${n}`)
                .join(', ')}.`}
            </AppText>
          ) : (
            <AppText colour="error">{outcome.message}</AppText>
          )}
        </Card>
      </Screen>
    </>
  );
}
