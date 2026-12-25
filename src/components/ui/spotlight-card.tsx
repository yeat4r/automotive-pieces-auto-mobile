import { useEffect, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { Easing, interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { familyFor, MaxContentWidth, Radius, Spacing, type Palette } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Text } from './text';

/**
 * A card with a light on one thing, large enough to run off its edge: the
 * registration card that names a car (the picker), the phone a part is
 * photographed with (the help page). The question on the other side, and the
 * answer — a gold button — under both.
 *
 * The light is the shop's gold, thinned until it is only warmth: on white by
 * day, a plain lamp on graphite by night. The drawing settles into place as
 * the card appears, and then keeps still.
 */
export function SpotlightCard({
  kicker,
  title,
  lead,
  art,
  ratio,
  tilt = 0,
  children,
  testID,
}: {
  kicker?: string;
  title: string;
  lead?: string;
  /** The drawing, at the width it is given. */
  art: (width: number) => ReactNode;
  /** Its height over its width. */
  ratio: number;
  /** Degrees, for a drawing that lies on the card rather than stands on it. */
  tilt?: number;
  children: ReactNode;
  testID?: string;
}) {
  const styles = useStyles();
  const { rtl } = useI18n();
  const card = Math.min(useWindowDimensions().width, MaxContentWidth) - Spacing.three * 2;
  const width = Math.round(Math.min(184, card * 0.46));
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const room = { [rtl ? 'paddingLeft' : 'paddingRight']: width - OFF - Spacing.three };

  const come = useSharedValue(0);
  useEffect(() => {
    come.set(withDelay(80, withTiming(1, { duration: 720, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System })));
  }, [come]);
  const side = rtl ? -1 : 1;
  const settle = useAnimatedStyle(() => ({
    opacity: interpolate(come.get(), [0, 0.5], [0, 1], 'clamp'),
    transform: [{ translateX: (1 - come.get()) * 26 * side }, { rotate: `${tilt + (1 - come.get()) * 9 * side}deg` }],
  }));

  return (
    <View style={[styles.card, rtl ? styles.lightLeft : styles.lightRight]} testID={testID}>
      <Animated.View
        style={[styles.art, { [rtl ? 'left' : 'right']: -OFF, top: Math.round(HEAD / 2 + Spacing.three - (width * ratio) / 2) }, settle]}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {art(width)}
      </Animated.View>
      <View style={[styles.words, room]}>
        {kicker ? <Text style={[styles.kicker, align, { fontFamily: familyFor('bodySemi', rtl) }]}>{kicker}</Text> : null}
        <Text style={[styles.title, align, { fontFamily: familyFor('headingStrong', rtl) }]}>{title}</Text>
        {lead ? <Text style={[styles.lead, align, { fontFamily: familyFor('body', rtl) }]}>{lead}</Text> : null}
      </View>
      {children}
    </View>
  );
}

/** What of the drawing runs off the card, and the room above the button. */
const OFF = 14;
const HEAD = 128;

/** The light, on the side the drawing stands, falling off into the card. */
const light = (C: Palette, dark: boolean, at: string) => ({ backgroundImage: `radial-gradient(circle at ${at} 32%, ${dark ? '#4c4c50' : '#fff0c2'} 0%, ${C.card} 58%)` });

const useStyles = themed(({ C, dark, Elevation }) => ({
  lightRight: light(C, dark, '82%'),
  lightLeft: light(C, dark, '18%'),
  card: { gap: Spacing.three, padding: Spacing.four - 4, borderRadius: Radius.sheet, overflow: 'hidden', backgroundColor: C.card, ...Elevation.resting },
  art: { position: 'absolute' },
  words: { minHeight: HEAD, justifyContent: 'center', gap: Spacing.one },
  kicker: { fontSize: 12, lineHeight: 16, letterSpacing: 1, textTransform: 'uppercase', color: C.textMuted },
  title: { fontSize: 23, lineHeight: 29, letterSpacing: -0.4, color: C.text },
  lead: { fontSize: 14, lineHeight: 20, color: C.textMuted },
}));
