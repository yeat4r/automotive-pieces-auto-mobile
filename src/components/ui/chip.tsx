import { Feather } from '@expo/vector-icons';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { familyFor, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Spring } from '@/lib/motion';
import { Text } from './text';

/**
 * The three steps of the garage picker, across the top of it.
 *
 * One row says three things: how far along (the bars, in gold), what is being
 * asked (the current step's word), and what has been answered — "Renault ·
 * Clio IV · Motorisation" — which is the question a customer actually has at
 * step three. An answered step is also the way back to it. There used to be
 * bars with "Étape 1 sur 3" under them and, under those, three pills saying
 * the same again.
 *
 * Steps not reached yet are dimmed and inert: nothing here looks pressable
 * unless it is.
 */
export type TrailStep = {
  /** The chosen value once the step is done, otherwise what it is asking. */
  label: string;
  state: 'done' | 'current' | 'upcoming';
  /** Present only on a done step — goes back to it. */
  onPress?: () => void;
};

export function Trail({ steps }: { steps: TrailStep[] }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const at = Math.max(0, steps.findIndex((s) => s.state === 'current'));

  return (
    <View style={[styles.trail, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
      {steps.map((step, i) => (
        <Pressable
          key={i}
          accessibilityRole={step.onPress ? 'button' : undefined}
          // Heard as "Modèle, étape 2 sur 3": what the bars show.
          accessibilityLabel={i === at ? `${step.label}, ${t('look.stepOf', { n: at + 1, total: steps.length })}` : step.label}
          accessibilityState={{ selected: i === at }}
          disabled={!step.onPress}
          onPress={step.onPress}
          style={({ pressed }) => [styles.step, pressed && step.onPress && styles.pressed]}
        >
          <View style={styles.bar}>{step.state === 'upcoming' ? null : <Reached fresh={step.state === 'current'} rtl={rtl} />}</View>
          <View style={[styles.words, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            {step.state === 'done' ? <Feather name="check" size={13} color={C.success} /> : null}
            <Text
              numberOfLines={1}
              // Three to a row: past this "Motorisation" would break in two.
              grow={1.25}
              style={[
                styles.label,
                {
                  fontFamily: familyFor(step.state === 'upcoming' ? 'bodyMedium' : 'bodySemi', rtl),
                  color: step.state === 'upcoming' ? C.textFaint : C.text,
                  textAlign: rtl ? 'right' : 'left',
                },
              ]}
            >
              {step.label}
            </Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** The gold of a step that is reached. The one just reached fills as the screen comes in: the step was taken now. */
function Reached({ fresh, rtl }: { fresh: boolean; rtl: boolean }) {
  const styles = useStyles();
  const share = useSharedValue(fresh ? 0 : 1);
  useEffect(() => {
    share.set(withDelay(160, withSpring(1, Spring.travel)));
  }, [share]);
  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: `${(share.get() - 1) * (rtl ? -100 : 100)}%` }] }));
  return <Animated.View style={[styles.fill, fill]} />;
}

const useStyles = themed(({ C }) => ({
  trail: { gap: 6, paddingTop: Spacing.one },
  step: { flex: 1, minHeight: Tap.min, gap: 6, paddingTop: Spacing.two },
  pressed: { opacity: 0.6 },
  bar: { height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: C.buttonPressed },
  fill: { height: 4, borderRadius: 2, backgroundColor: C.accent },
  words: { alignItems: 'center', gap: 4 },
  label: { flexShrink: 1, fontSize: 13, lineHeight: 18 },
}));
