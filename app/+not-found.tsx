import { Link } from 'expo-router';

import { AppText } from '../src/ui/components/AppText.tsx';
import { Screen } from '../src/ui/components/Screen.tsx';

export default function NotFound() {
  return (
    <Screen title="Page not found">
      <AppText colour="textSecondary">This link does not lead anywhere in Jambo.</AppText>
      <Link href="/" accessibilityRole="link">
        <AppText variant="label" colour="accent">
          Go to Home
        </AppText>
      </Link>
    </Screen>
  );
}
