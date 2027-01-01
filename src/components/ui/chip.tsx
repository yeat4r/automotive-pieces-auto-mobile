import { Feather } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { familyFor, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { FillBar } from './fill-bar';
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
 * As a step opens, the bar of the one before it fills to its end and glints
 * there: that answer is given. The step's own starts, and stands half way
 * until it has its answer too. Three bars full while the third question was
 * still being asked said the opposite.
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
          <Bar step={step.state} last={i === at - 1} />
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

const HALF = 0.5;

/** A step's bar. The two that have just changed do it in front of the customer, as the screen comes in: the step was taken now. */
function Bar({ step, last }: { step: TrailStep['state']; /** The answer just given. */ last: boolean }) {
  if (step === 'upcoming') return <FillBar share={0} />;
  if (step === 'current') return <FillBar share={HALF} from={0} after={520} />;
  return <FillBar share={1} from={last ? HALF : 1} after={300} spark />;
}

const useStyles = themed(() => ({
  trail: { gap: 8, paddingTop: Spacing.one },
  step: { flex: 1, minHeight: Tap.min, gap: 7, paddingTop: Spacing.two },
  pressed: { opacity: 0.6 },
  words: { alignItems: 'center', gap: 4 },
  label: { flexShrink: 1, fontSize: 13, lineHeight: 18 },
}));
