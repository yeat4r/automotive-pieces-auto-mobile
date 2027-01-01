import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { familyFor, MaxContentWidth, Radius, Spacing, Tap, type Palette } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { NavCar } from '@/illustrations/vehicle';
import { shortCarName } from '@/lib/car-name';
import { useGarage, type SavedVehicle } from '@/store/garage';
import { Dock, DOCK } from './dock';
import { MakeLogo } from './make-logo';
import { Text } from './text';
import { ZoomTo } from './zoom';

/** The picture's side, and how far down the sheet starts to cover it. */
const ART = 150;
/** The same beside the name, on a page where the list is what matters. */
const SMALL = 84;

/**
 * The head of a page of parts — a family, a job, a maker: its name, the picture on a
 * lit studio floor, and the car everything under it is judged against. The
 * white sheet with the parts comes up over its foot.
 *
 * Kept short, because the parts are what the page is for: the picture stands
 * beside the words rather than over them, and the first row of parts is
 * whole on a phone in the hand.
 *
 * It has depth: the picture goes slower than the page and steps back as it
 * leaves. Once the head has gone up, a bar comes down with the way back, the
 * name and the same `action`; draw it with `StageDock`, over the page.
 */
export function StageHead({
  title,
  line,
  art,
  behind,
  action,
  car,
  small = false,
  foot,
  y,
  onBack,
  onHeight,
}: {
  title: string;
  /** One short line under the name. */
  line?: string;
  /** The picture, given the size it has. */
  art: (size: number) => ReactNode;
  /** On the wall behind it, over the studio's own light. */
  behind?: ReactNode;
  /** At the end of the title's line: a 44 square. */
  action?: ReactNode;
  /** The car it is about, when that is not the one being driven. */
  car?: SavedVehicle | null;
  /** The picture beside the name instead of under it. */
  small?: boolean;
  /** What stands at its foot in the car's place. */
  foot?: ReactNode;
  y: SharedValue<number>;
  onBack: () => void;
  onHeight: (height: number) => void;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // The picture starts under the title, however many lines it took.
  const [bar, setBar] = useState<number>(Tap.min);
  const size = small ? SMALL : Math.round(Math.min(ART, Math.min(width, MaxContentWidth) * 0.4));
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const far = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.max(0, y.get()) * 0.3 }, { scale: interpolate(y.get(), [-200, 0, 260], [1.2, 1, 0.84], Extrapolation.CLAMP) }],
  }));
  return (
    <View style={[styles.hero, rtl ? styles.lightLeft : styles.lightRight, { paddingTop: insets.top + Spacing.two }]} onLayout={(e) => onHeight(Math.round(e.nativeEvent.layout.height))}>
      {behind}
      <View style={[row, styles.bar]} onLayout={(e) => setBar(Math.round(e.nativeEvent.layout.height))}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('a11y.back')} onPress={onBack} style={styles.back}>
          <Feather name={rtl ? 'arrow-right' : 'arrow-left'} size={22} color={C.text} />
        </Pressable>
        {/* A long name ("Steering & suspension arms") wraps to a second,
            smaller line rather than losing its end. */}
        <Text accessibilityRole="header" numberOfLines={2} style={[styles.title, title.length > 18 && styles.titleLong, { fontFamily: familyFor('headingStrong', rtl), textAlign: rtl ? 'right' : 'left' }]}>
          {title}
        </Text>
        {action}
        {small ? <View style={{ width: size }} /> : null}
      </View>
      <Animated.View style={[styles.art, { top: insets.top + Spacing.two + (small ? 0 : bar), width: size, height: size }, rtl ? { left: Spacing.three } : { right: Spacing.three }, far]} pointerEvents="none">
        {/* Where the system brings the card that was tapped here itself, this is what its picture becomes. */}
        <ZoomTo style={styles.target}>
          <>{art(size)}</>
        </ZoomTo>
      </Animated.View>
      <View style={{ minHeight: small ? size - bar : size - Spacing.one, justifyContent: 'space-between' }}>
        <Text style={[styles.line, { fontFamily: familyFor('body', rtl), textAlign: rtl ? 'right' : 'left', alignSelf: rtl ? 'flex-end' : 'flex-start', maxWidth: Math.min(width, MaxContentWidth) - Spacing.three * 3 - size }]}>{line ?? ' '}</Text>
        {foot ? null : <ForCar car={car ?? null} />}
      </View>
      {foot}
    </View>
  );
}

/**
 * Which car this page is for (the owner, October 2026: "what you are
 * shopping for"): its maker's mark and its name, and the way to change it.
 * Without one, the way to choose it.
 */
function ForCar({ car }: { car: SavedVehicle | null }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const active = useGarage((s) => car ?? s.active);
  const name = useGarage((s) => shortCarName(car ?? s.active, s.vehicles));
  const words = active ? t('look.shoppingForShort', { car: name }) : t('look.noVehicleLine');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={active ? `${words}, ${t('home.change')}` : words}
      onPress={() => (active ? router.navigate('/garage') : router.push('/garage/ajouter'))}
      style={({ pressed }) => [styles.car, { flexDirection: rtl ? 'row-reverse' : 'row', alignSelf: rtl ? 'flex-end' : 'flex-start' }, pressed && styles.carPressed]}
      testID="family-car"
    >
      {active ? (
        <MakeLogo name={active.makeName} slug={active.makeSlug} size={28} lifted={false} />
      ) : (
        <View style={styles.carIcon}>
          <NavCar size={15} color={C.text} />
        </View>
      )}
      <Text numberOfLines={1} style={[styles.carText, { fontFamily: familyFor('bodySemi', rtl) }]}>
        {words}
      </Text>
      <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={16} color={C.textMuted} />
    </Pressable>
  );
}

/** Where one is and the way back, once the head has gone up: a long list had neither, short of scrolling all the way to the top. */
export function StageDock({ title, action, y, height, onBack }: { title: string; action?: ReactNode; y: SharedValue<number>; height: number; onBack: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <Dock y={y} at={height - insets.top - DOCK - Spacing.four}>
      <View style={[{ flexDirection: rtl ? 'row-reverse' : 'row' }, styles.dock]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('a11y.back')} onPress={onBack} style={({ pressed }) => [styles.square, pressed && { backgroundColor: C.surface }]}>
          <Feather name={rtl ? 'arrow-right' : 'arrow-left'} size={22} color={C.text} />
        </Pressable>
        <Text numberOfLines={1} style={[styles.dockName, { fontFamily: familyFor('heading', rtl) }]}>
          {title}
        </Text>
        {action ?? <View style={styles.square} />}
      </View>
    </Dock>
  );
}

/** A round button for the head and its bar: the same glyph in both. */
export function StageAction({ icon, label, onPress, testID }: { icon: React.ComponentProps<typeof Feather>['name']; label: string; onPress: () => void; testID?: string }) {
  const { C } = useTheme();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.square, styles.action, pressed && { backgroundColor: C.surfacePressed }]} testID={testID}>
      <Feather name={icon} size={20} color={C.text} />
    </Pressable>
  );
}

/** The studio the picture is taken in: a light behind it, on whichever side it stands, falling off into the page. */
const light = (C: Palette, at: string) => ({
  backgroundImage: `radial-gradient(circle at ${at} 56%, ${C.stageLight} 0%, ${C.stage} 78%)`,
});

const useStyles = themed(({ C, Elevation }) => ({
  lightRight: light(C, '78%'),
  lightLeft: light(C, '22%'),
  hero: { backgroundColor: C.stage, paddingHorizontal: Spacing.three, paddingBottom: Radius.sheet + Spacing.three, overflow: 'hidden' },
  bar: { alignItems: 'center', gap: Spacing.one, minHeight: Tap.min },
  back: { width: Tap.min, height: Tap.min, alignItems: 'center', justifyContent: 'center', marginHorizontal: -Spacing.two },
  title: { flex: 1, fontSize: 28, lineHeight: 34, letterSpacing: -0.6, color: C.text, paddingHorizontal: Spacing.two },
  titleLong: { fontSize: 22, lineHeight: 27 },
  art: { position: 'absolute' },
  target: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  line: { paddingTop: Spacing.two, fontSize: 15, lineHeight: 20, color: C.textMuted },
  car: {
    alignItems: 'center',
    gap: Spacing.two,
    maxWidth: '100%',
    minHeight: Tap.min,
    paddingLeft: 6,
    paddingRight: 12,
    borderRadius: Tap.min / 2,
    backgroundColor: C.stageCard,
    ...Elevation.resting,
  },
  carPressed: { backgroundColor: C.surfacePressed },
  carIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  carText: { flexShrink: 1, fontSize: 14, lineHeight: 18, color: C.text },
  dock: { alignItems: 'center', gap: Spacing.two },
  square: { width: Tap.min, height: Tap.min, borderRadius: Tap.min / 2, alignItems: 'center', justifyContent: 'center' },
  action: { backgroundColor: C.stageCard },
  dockName: { flex: 1, textAlign: 'center', fontSize: 17, lineHeight: 23, color: C.text },
}));
