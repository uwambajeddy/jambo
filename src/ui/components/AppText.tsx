import { Text, type TextProps } from 'react-native';

import { useTheme } from '../theme/ThemeProvider.tsx';
import { TYPE, type ColourRoles, type TypeRole, type TypeStyle } from '../theme/tokens.ts';

type TextColour = Extract<
  keyof ColourRoles,
  'text' | 'textSecondary' | 'accent' | 'success' | 'error' | 'tonalText' | 'onPrimary'
>;

/** Interface text in a Phase 3 type role. Sizes scale with the system font size (NFR-017). */
export function AppText({
  variant = 'body',
  colour = 'text',
  style,
  ...props
}: TextProps & { variant?: TypeRole; colour?: TextColour }) {
  const { colours } = useTheme();
  const { fontFamily, fontSize, lineHeight, letterSpacing }: TypeStyle = TYPE[variant];
  return (
    <Text
      {...props}
      style={[
        { fontFamily, fontSize, lineHeight, letterSpacing, color: colours.roles[colour] },
        variant === 'runningHead' && { textTransform: 'uppercase' },
        style,
      ]}
    />
  );
}
