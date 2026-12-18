import { Link } from 'expo-router';

import { AppText } from '../../src/ui/components/AppText.tsx';
import { Card } from '../../src/ui/components/Card.tsx';
import { Screen } from '../../src/ui/components/Screen.tsx';

/**
 * Bible tab placeholder. The reader stays behind Gate 1: the ScriptureText renderer is chosen
 * on phone evidence (D-1 to D-4), so no reading experience is built in M2a.
 */
export default function BibleScreen() {
  return (
    <Screen title="Bible">
      <Card>
        <AppText variant="titleS">Reader not built yet</AppText>
        <AppText colour="textSecondary">
          The reader waits for Gate 1, when the text renderer is chosen on phone evidence.
        </AppText>
        <Link href="/read/GEN/1" accessibilityRole="link">
          <AppText variant="label" colour="accent">
            Check the chapter model (Genesis 1)
          </AppText>
        </Link>
      </Card>
    </Screen>
  );
}
