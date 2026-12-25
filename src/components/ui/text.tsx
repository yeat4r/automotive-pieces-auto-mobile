import { StyleSheet, Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { familyFor, Type, type FontRole, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useMaybeI18n } from '@/i18n/provider';

/**
 * Every piece of text in the app.
 *
 * It exists for two reasons, both of which are bugs that happened in the
 * first draft of the picker.
 *
 * The font family has to be chosen per language — Montserrat has no Arabic
 * glyphs (Archivo, before it, had none either), so an Arabic heading rendered as a row of boxes. Doing that lookup
 * inside the text component means no screen can forget it.
 *
 * And `writingDirection` has to be stated. React Native infers direction from
 * the string's own characters, so a French model name inside an Arabic screen
 * ("Clio IV" in a right-to-left list) laid itself out left-aligned in a
 * right-aligned row and the punctuation ended up on the wrong side.
 */
export type Variant =
  | 'hero'
  | 'screenTitle'
  | 'sectionTitle'
  | 'rowTitle'
  | 'body'
  | 'label'
  | 'hint';

const ROLE: Record<Variant, FontRole> = {
  hero: 'headingStrong',
  screenTitle: 'headingStrong',
  sectionTitle: 'heading',
  rowTitle: 'bodySemi',
  body: 'body',
  label: 'display',
  hint: 'body',
};

const TONE: Record<Variant, ThemeColor> = {
  hero: 'text',
  screenTitle: 'text',
  sectionTitle: 'text',
  rowTitle: 'text',
  body: 'text',
  label: 'textMuted',
  hint: 'textMuted',
};

type Props = TextProps & {
  variant?: Variant;
  /** Override the colour — for text on navy, or a failure in red. From the hour's palette (`C.danger`), so it follows it. */
  tone?: string;
};

export function Text({ variant = 'body', tone, style, ...rest }: Props) {
  const { C } = useTheme();
  // The page for a crash (ui/route-error) can stand outside the language provider: it is in French there.
  const rtl = useMaybeI18n()?.rtl ?? false;

  const base: TextStyle = {
    ...Type[variant],
    fontFamily: familyFor(ROLE[variant], rtl),
    color: tone ?? C[TONE[variant]],
    writingDirection: rtl ? 'rtl' : 'ltr',
    textAlign: rtl ? 'right' : 'left',
    // Android pads a font above and below its line by default, so the same
    // label sat a pixel or two low in every pill and button. Off, it sits
    // where it does on the iPhone.
    includeFontPadding: false,
    // Uppercase is applied here rather than to the string, so the same
    // dictionary entry can be shouted in one place and spoken in another — and
    // because `toUpperCase()` on Arabic is a no-op that would have left the
    // Arabic labels looking unstyled beside the French ones.
    ...(variant === 'label' && !rtl ? { textTransform: 'uppercase' as const } : null),
  };

  // Lines broken as the iPhone's own labels break them: a last word is not
  // left alone on its line when one more can keep it company.
  return <RNText lineBreakStrategyIOS="standard" {...rest} style={StyleSheet.compose(base, style)} />;
}
