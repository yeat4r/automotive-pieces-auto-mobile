import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { API_BASE_URL } from '@/constants/config';
import { Fonts, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { PICTURE } from '@/lib/motion';
import { findMark, MarkGlyph } from './make-logo';
import { Text } from './text';

const at = (logoUrl: string) => (logoUrl.startsWith('http') ? logoUrl : `${API_BASE_URL}${logoUrl}`);

/**
 * A parts maker's sign, as over its own door: the logo uploaded in
 * /admin/catalogue/marques, else its real mark where one is on record
 * (illustrations/marques), else its name in type. Never a logo drawn for it.
 */
export function MakerSign({ name, slug, logoUrl, size }: { name: string; slug: string; logoUrl: string | null; size: number }) {
  const { C } = useTheme();
  const styles = useStyles();
  const mark = findMark('parts', slug) ?? findMark('parts', name);
  // Clear of the car's pill, which lies 48 above the foot of the picture's square (ui/stage-head).
  const height = Math.min(Math.round(size * 0.64), size - 56);
  return (
    <View style={[styles.sign, { width: size, height }, logoUrl ? styles.plate : null]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {logoUrl ? (
        <Image source={{ uri: at(logoUrl) }} style={{ width: size - Spacing.four, height: height - Spacing.four }} contentFit="contain" transition={PICTURE} />
      ) : mark ? (
        <MarkGlyph mark={mark} size={Math.round(height * 0.58)} color={C.mark} />
      ) : (
        <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1} style={styles.word}>
          {name}
        </Text>
      )}
    </View>
  );
}

/**
 * The light a sign throws on the wall behind it, in its own colours: the
 * logo again, large and out of focus. A maker without an uploaded logo has
 * no colour on record, and its sign hangs in the studio's plain light.
 */
export function SignGlow({ logoUrl, rtl, middle }: { logoUrl: string | null; rtl: boolean; /** How far down the wall the sign hangs, of its height. */ middle: number }) {
  const { C } = useTheme();
  const styles = useStyles();
  if (!logoUrl) return null;
  const y = `${Math.round(middle * 100)}%`;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image source={{ uri: at(logoUrl) }} style={[styles.glow, rtl ? { left: -GLOW * 0.36 } : { right: -GLOW * 0.36 }]} contentFit="fill" blurRadius={36} transition={300} accessible={false} />
      {/* Round, and gone into the wall before the logo's own edges show. */}
      <View style={[StyleSheet.absoluteFill, { backgroundImage: `radial-gradient(circle at ${rtl ? 21 : 79}% ${y}, ${C.stage}00 0%, ${C.stage}80 26%, ${C.stage} 52%)` }]} />
    </View>
  );
}

/** Wide enough that its edges are where the light has already gone. */
const GLOW = 540;

const useStyles = themed(({ C, dark, Elevation }) => ({
  sign: { borderRadius: 24, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', overflow: 'visible', ...Elevation.lifted },
  // An uploaded logo keeps the white it was made for, day and night.
  plate: { backgroundColor: C.plate },
  // A maker's name standing in for a mark: the shop's heavy italic, as on the "Nos marques" tiles.
  word: { fontFamily: Fonts.headingStrong, fontSize: 24, color: C.mark, fontStyle: 'italic', paddingHorizontal: Spacing.two },
  glow: { position: 'absolute', top: '-30%', width: GLOW, height: '160%', opacity: dark ? 0.4 : 0.75 },
}));
