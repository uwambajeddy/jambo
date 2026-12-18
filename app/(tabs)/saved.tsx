import { AppText } from '../../src/ui/components/AppText.tsx';
import { Screen } from '../../src/ui/components/Screen.tsx';

/** Saved placeholder: bookmarks and highlights are M3 work (after Gate 1). */
export default function SavedScreen() {
  return (
    <Screen title="Saved">
      <AppText colour="textSecondary">
        Bookmarks and highlights arrive in a later milestone.
      </AppText>
    </Screen>
  );
}
