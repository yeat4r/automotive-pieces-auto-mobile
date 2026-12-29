import { useState } from 'react';
import { View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { useToastAbove } from '@/hooks/use-toast-above';
import { tabBarFootprint } from '@/components/tab-bar';

/**
 * The bottom of a screen that exists to be acted on: the product page's
 * "Ajouter au panier", the basket's "Passer la commande", checkout's
 * "Continuer".
 *
 * Pinned, because the action has to be under the thumb whatever the
 * customer has scrolled to — a product page whose button is 900pt below the
 * description has no button as far as a phone is concerned. It carries the
 * home-indicator inset itself, so the button never sits under the swipe bar,
 * and `inTabs` drops that inset when the tab bar already accounts for it.
 */
export function StickyBar({
  children,
  inTabs = false,
  style,
}: {
  children: React.ReactNode;
  inTabs?: boolean;
  style?: ViewStyle;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  useToastAbove(height);
  return (
    // In the tabs the bar floats over the screen's end (components/tab-bar):
    // this one runs on under it, so its buttons sit just above the glass.
    <View onLayout={(e) => setHeight(Math.round(e.nativeEvent.layout.height))} style={[styles.bar, { paddingBottom: (inTabs ? tabBarFootprint(insets.bottom) : insets.bottom) + Spacing.three }, style]}>
      <View style={styles.inner}>{children}</View>
    </View>
  );
}

/** What the bar covers of the page's end; a list above it keeps that much more room. */
export const BAR_CORNER = 24;

const useStyles = themed(({ C, dark, shadow }) => ({
  bar: {
    // Over the end of what scrolls behind it, so its corners show the page and not a gap.
    marginTop: -BAR_CORNER,
    borderTopLeftRadius: BAR_CORNER,
    borderTopRightRadius: BAR_CORNER,
    backgroundColor: C.card,
    ...(dark ? {} : shadow(-4, 18, 0.05)),
    paddingTop: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.two,
  },
}));
