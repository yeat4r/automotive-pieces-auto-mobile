import { Platform, StyleSheet, Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { familyFor, Type, type FontRole, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useMaybeI18n } from '@/i18n/provider';
import { reading } from '@/lib/format';
import { growth, textScale } from '@/lib/text-size';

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
 * right-aligned row and the punctuation ended up on the wrong side. One that
 * may be cut to fit is read its own way, and still stands on the right
 * (lib/format `reading`): what is cut is then its end.
 *
 * It grows with the phone's own "larger text", the small ones the furthest
 * (lib/text-size), and takes the lines it needs to stay whole.
 * `maxFontSizeMultiplier` holds one that stands in a piece of fixed size — a
 * badge, a dial, the tab bar — to its size and its lines.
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
  /** The furthest it follows a larger text setting, when its size alone would say further. It still takes the lines it needs. */
  grow?: number;
};

export function Text({ variant = 'body', tone, style, numberOfLines, grow, maxFontSizeMultiplier, ...rest }: Props) {
  const { C } = useTheme();
  // The page for a crash (ui/route-error) can stand outside the language provider: it is in French there.
  const rtl = useMaybeI18n()?.rtl ?? false;

  const base: TextStyle = {
    ...Type[variant],
    fontFamily: familyFor(ROLE[variant], rtl),
    color: tone ?? C[TONE[variant]],
    writingDirection: !rtl ? 'ltr' : numberOfLines && typeof rest.children === 'string' ? reading(rest.children) : 'rtl',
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

  const { fontSize = 14, lineHeight } = (StyleSheet.flatten([base, style]) ?? {}) as TextStyle;
  const most = maxFontSizeMultiplier ?? grow ?? growth(fontSize);
  const k = Math.min(textScale(), most);
  // In a browser it is made larger here; a phone does it by itself.
  const size = Platform.OS === 'web' && k > 1 ? { fontSize: fontSize * k, lineHeight: lineHeight ? lineHeight * k : undefined } : null;
  // Made larger, it has the lines it then needs: a name cut at two was whole before.
  const lines = numberOfLines && maxFontSizeMultiplier === undefined && k > 1.08 ? Math.ceil(numberOfLines * k) : numberOfLines;

  // Lines broken as the iPhone's own labels break them: a last word is not
  // left alone on its line when one more can keep it company.
  return <RNText lineBreakStrategyIOS="standard" {...rest} numberOfLines={lines} maxFontSizeMultiplier={most} style={size ? [base, style, size] : StyleSheet.compose(base, style)} />;
}
