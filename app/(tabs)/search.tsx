import { AppText } from '../../src/ui/components/AppText.tsx';
import { Screen } from '../../src/ui/components/Screen.tsx';

/** Search placeholder: search is M3 work (after Gate 1). */
export default function SearchScreen() {
  return (
    <Screen title="Search">
      <AppText colour="textSecondary">Search arrives in a later milestone.</AppText>
    </Screen>
  );
}
