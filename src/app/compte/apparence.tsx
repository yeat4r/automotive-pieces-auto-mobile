import { Feather } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RoadScene } from '@/components/road-scene';
import { PressScale } from '@/components/ui/press-scale';
import { Brand, familyFor, Palettes, Radius, Spacing, Tap } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { ScreenPreview } from '@/illustrations/screen-preview';
import { feel } from '@/lib/haptics';
import { useAppearance, type AppearanceChoice } from '@/store/appearance';

const CHOICES: AppearanceChoice[] = ['auto', 'light', 'dark'];
/** The page between the two, the blue of the sky just after the sun. Straight from white to near black it went through grey. */
const DUSK = '#8493bd';
const TURN = { duration: 1100, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.System };

/**
 * Apparence: day, night, or as the phone is set.
 *
 * The choice is not a switch that flips the colours; it is the hour, and one
 * watches it pass. The sun goes down behind the hills, the village lights its
 * windows, the car puts its headlights on — and the page under the road
 * darkens with the sky, on the same clock, rather than jumping. The rest of
 * the app has changed by the time anyone goes back to it.
 *
 * Under it the three choices, each a small picture of the home screen as it
 * will look, as the phone's own settings show theirs.
 */
export default function AppearanceScreen() {
  const { dark } = useTheme();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const choice = useAppearance((s) => s.choice);
  const choose = useAppearance((s) => s.choose);
  const hour = useSharedValue(dark ? 1 : 0);

  // The clock follows the app's own hour, so the phone turning dark by itself is watched here too.
  useEffect(() => {
    hour.set(withTiming(dark ? 1 : 0, TURN));
  }, [dark, hour]);

  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (pending.current && clearTimeout(pending.current)), []);
  const pick = (next: AppearanceChoice) => {
    if (next === choice) return;
    feel.tick();
    // The sky first, and the forty screens behind it a moment later: repainting them all at once would hold up its first frames.
    if (next !== 'auto') hour.set(withTiming(next === 'dark' ? 1 : 0, TURN));
    if (pending.current) clearTimeout(pending.current);
    pending.current = setTimeout(() => choose(next), next === 'auto' ? 0 : 60);
  };

  const page = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(hour.get(), [0, 0.5, 1], [Palettes.light.background, DUSK, Palettes.dark.background]) }));
  const ink = useAnimatedStyle(() => ({ color: interpolateColor(hour.get(), [0, 1], [Palettes.light.text, Palettes.dark.text]) }));
  const quiet = useAnimatedStyle(() => ({ color: interpolateColor(hour.get(), [0, 1], [Palettes.light.textMuted, Palettes.dark.textMuted]) }));

  const column = Math.min(width, COLUMN);
  const tile = Math.min(118, (column - Spacing.three * 2 - Spacing.three * 2) / 3);
  // The road takes what the three choices leave, and never less than the car needs.
  const scene = Math.max(300, Math.min((width * 430) / 390, height * 0.56));
  // In a browser window wider than it is tall, the road keeps its proportions in the middle of the page.
  const across = width > scene * 1.5 ? Math.round(scene * 1.3) : width;

  return (
    <Animated.View style={[styles.root, page]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView bounces={false} contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.four }}>
        <View style={[styles.window, { width: across }]}>
          <RoadScene width={across} height={scene} hour={hour} lit={dark} mirrored={rtl} />
        </View>
        <Animated.View style={[styles.panel, page]}>
          <View style={styles.column}>
            <Animated.Text accessibilityRole="header" style={[styles.title, { fontFamily: familyFor('headingStrong', rtl), textAlign: rtl ? 'right' : 'left' }, ink]}>
              {t('theme.title')}
            </Animated.Text>
            <View accessibilityRole="radiogroup" accessibilityLabel={t('theme.title')} style={[styles.choices, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              {CHOICES.map((c) => (
                <Choice key={c} choice={c} on={c === choice} width={tile} label={t(`theme.${c}`)} hint={c === 'auto' ? t('theme.autoWhy') : undefined} rtl={rtl} ink={ink} onPress={() => pick(c)} />
              ))}
            </View>
            <Animated.Text style={[styles.why, { fontFamily: familyFor('body', rtl), opacity: choice === 'auto' ? 1 : 0 }, quiet]} accessibilityElementsHidden={choice !== 'auto'}>
              {t('theme.autoWhy')}
            </Animated.Text>
          </View>
        </Animated.View>
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/compte'))}
        style={({ pressed }) => [styles.back, { top: insets.top + Spacing.two }, rtl ? { right: Spacing.three } : { left: Spacing.three }, pressed && styles.backPressed]}
      >
        <Feather name={rtl ? 'arrow-right' : 'arrow-left'} size={22} color={Brand.white} />
      </Pressable>
    </Animated.View>
  );
}

/** One hour of the day, as a picture of the app at that hour. */
function Choice({ on, label, hint, choice, width, rtl, ink, onPress }: { on: boolean; label: string; hint?: string; choice: AppearanceChoice; width: number; rtl: boolean; ink: object; onPress: () => void }) {
  const picked = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    picked.set(withSpring(on ? 1 : 0, { damping: 16, stiffness: 220, mass: 0.7, reduceMotion: ReduceMotion.System }));
  }, [on, picked]);
  const ring = useAnimatedStyle(() => ({ opacity: Math.min(1, picked.get()), transform: [{ scale: 0.96 + picked.get() * 0.04 }] }));
  const tick = useAnimatedStyle(() => ({ transform: [{ scale: picked.get() }] }));
  const inner = width - RING * 2;
  return (
    <PressScale
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      aria-checked={on}
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      scaleTo={0.96}
      style={[styles.choice, { width }]}
      testID={`theme-${choice}`}
    >
      <View style={{ padding: RING }}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.ring, ring]} />
        <ScreenPreview choice={choice} width={inner} />
        <View pointerEvents="none" style={[styles.edge, { margin: RING }]} />
        <Animated.View style={[styles.tick, rtl ? { left: RING + 6 } : { right: RING + 6 }, tick]}>
          <Feather name="check" size={15} color={Brand.navy950} />
        </Animated.View>
      </View>
      <Animated.Text numberOfLines={1} style={[styles.label, { fontFamily: familyFor(on ? 'bodySemi' : 'bodyMedium', rtl) }, ink]}>
        {label}
      </Animated.Text>
    </PressScale>
  );
}

const RING = 5;
/** Three pictures and their names: wider than this, on a tablet, they drift apart. */
const COLUMN = 460;

const styles = StyleSheet.create({
  root: { flex: 1 },
  window: { alignSelf: 'center' },
  panel: { marginTop: -Spacing.four, borderTopLeftRadius: Radius.sheet, borderTopRightRadius: Radius.sheet, paddingTop: Spacing.four },
  column: { width: '100%', maxWidth: COLUMN, alignSelf: 'center', paddingHorizontal: Spacing.three, gap: Spacing.three },
  title: { fontSize: 26, lineHeight: 34, letterSpacing: -0.3 },
  choices: { justifyContent: 'space-between' },
  choice: { alignItems: 'center', gap: Spacing.two },
  ring: { borderRadius: 21, borderWidth: 2.5, borderColor: Brand.gold500 },
  // A hairline round the picture, so a white home does not dissolve into a white page.
  edge: { ...StyleSheet.absoluteFill, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(122,142,184,0.35)' },
  tick: { position: 'absolute', bottom: RING + 6, width: 26, height: 26, borderRadius: 13, backgroundColor: Brand.gold500, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
  why: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
  // Smoked, not frosted: it lies on a noon sky and on a midnight one.
  back: { position: 'absolute', width: Tap.min, height: Tap.min, borderRadius: Tap.min / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,22,51,0.42)' },
  backPressed: { backgroundColor: 'rgba(8,22,51,0.62)' },
});

export { RouteError as ErrorBoundary } from '@/components/ui/route-error';
