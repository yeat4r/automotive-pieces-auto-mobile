import { useState, type ReactNode } from 'react';
import { View, type ScrollViewProps } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Dock } from '@/components/ui/dock';
import { Text } from '@/components/ui/text';
import { Veil } from '@/components/ui/veil';
import { familyFor, MaxContentWidth, Spacing, ZIndex } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { useI18n } from '@/i18n/provider';
import { HELD } from '@/lib/text-size';

/**
 * A tab's first screen: its name, large, at the head of the page and part of
 * it. It scrolls away with the page, and comes back small in a bar under the
 * clock — Catalogue, Mon garage and Mon compte alike.
 *
 * `dock` takes the place of the small name: the catalogue's search box, which
 * is worth more up there than the word "Catalogue". `action` stands at the end
 * of the title's line, a 44 square. `refreshes`: pulled down, it reads the
 * shop again (hooks/use-pull-refresh).
 *
 * The room the floating tab bar needs at the foot is kept here
 * (hooks/use-tab-bar-space), and the one the clock needs at the top. That one
 * is the title's own height and not the page's padding: a page with a padding
 * of its own took it away, and on the owner's iPhone "Mon garage" stood under
 * the clock (December 30, 2026). A browser has no notch to show it.
 */
export function TabScroll({
  title,
  action,
  dock,
  dockAt = 60,
  children,
  contentContainerStyle,
  refreshes = false,
  ...rest
}: Omit<ScrollViewProps, 'children' | 'refreshControl'> & { title: string; action?: ReactNode; dock?: ReactNode; dockAt?: number; refreshes?: boolean; children: ReactNode }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
  const { rtl } = useI18n();
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  const { refreshControl, gauge } = usePullRefresh(y, { top: insets.top });
  // Where the page starts is read once: a rotated phone re-reads it with the screen.
  const [from] = useState(HEAD - 20);

  const large = useAnimatedStyle(() => ({
    opacity: interpolate(y.get(), [from * 0.3, from], [1, 0], Extrapolation.CLAMP),
    // Pulled down, it grows a little from its own edge, as the system's titles do.
    transform: [{ scale: interpolate(y.get(), [-140, 0], [1.1, 1], Extrapolation.CLAMP) }],
  }));
  const bar = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [from * 0.6, from], [0, 1], Extrapolation.CLAMP) }));
  const small = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(y.get(), [from * 0.6, from + 8], [10, 0], Extrapolation.CLAMP) }] }));

  return (
    <View style={styles.root}>
      <Animated.ScrollView
        {...rest}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        refreshControl={refreshes ? refreshControl : undefined}
        contentContainerStyle={[{ paddingBottom: tabBarSpace }, contentContainerStyle]}
      >
        <View style={[styles.head, { height: insets.top + HEAD, flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Animated.View style={[styles.flex, { transformOrigin: rtl ? 'right center' : 'left center' }, large]}>
            <Text accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={HELD} style={[styles.title, { fontFamily: familyFor('headingStrong', rtl), textAlign: rtl ? 'right' : 'left' }]}>
              {title}
            </Text>
          </Animated.View>
          {action}
        </View>
        {children}
      </Animated.ScrollView>
      {refreshes ? gauge : null}
      {dock ? (
        <Dock y={y} at={dockAt}>
          {dock}
        </Dock>
      ) : (
        <Animated.View pointerEvents="none" style={[styles.bar, { height: insets.top + BAR }, bar]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Veil />
          <Animated.View style={small}>
            <Text numberOfLines={1} maxFontSizeMultiplier={HELD} style={[styles.name, { fontFamily: familyFor('heading', rtl) }]}>
              {title}
            </Text>
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

/** The large title's own room, and the small bar's. */
const HEAD = 64;
const BAR = 46;

const useStyles = themed(({ C }) => ({
  root: { flex: 1, backgroundColor: C.background },
  head: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', alignItems: 'flex-end', gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: 6 },
  flex: { flex: 1, minWidth: 0 },
  title: { fontSize: 30, lineHeight: 42, letterSpacing: -0.6, color: C.text },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: ZIndex.header, justifyContent: 'flex-end', alignItems: 'center', borderBottomWidth: 0 },
  name: { fontSize: 17, lineHeight: BAR, color: C.text, paddingHorizontal: Spacing.four },
}));

