import { Feather } from '@expo/vector-icons';
import { useEffect, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Border, familyFor, Radius, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import { Spring } from '@/lib/motion';
import { Fold } from './fold';
import { Skeleton } from './skeleton';
import { Text } from './text';

/**
 * One answer among several, one line each. What goes with an answer — its
 * deadline, what it asks for, who pays — is said once it is the one that is
 * given, and the card grows to say it: five answers with their small print
 * under them are a page of small print (Uber's list, Open UI 1466726810).
 *
 * `closed` is why it can no longer be given.
 */
export function GrowingChoice({ icon, title, closed, selected, onPress, children }: { icon: React.ComponentProps<typeof Feather>['name']; title: string; closed?: string | null; selected: boolean; onPress: () => void; children?: ReactNode }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const on = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    on.set(withSpring(selected ? 1 : 0, Spring.smooth));
  }, [selected, on]);
  const edge = useAnimatedStyle(() => ({ borderColor: interpolateColor(on.get(), [0, 1], [C.card, C.ink]) }));
  const disc = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(on.get(), [0, 1], [C.surface, C.ink]) }));
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled: Boolean(closed) }}
      aria-checked={selected}
      disabled={Boolean(closed)}
      onPress={() => {
        if (selected) return;
        feel.tick();
        onPress();
      }}
    >
      {({ pressed }) => (
        <Animated.View style={[styles.card, closed ? styles.closed : edge, pressed && !selected && styles.pressed]}>
          <View style={[styles.head, row]}>
            <Animated.View style={[styles.disc, closed ? null : disc]}>
              <Feather name={icon} size={18} color={closed ? C.textFaint : selected ? C.onInk : C.text} />
            </Animated.View>
            <View style={styles.words}>
              <Text tone={closed ? C.textFaint : C.text} style={[styles.title, align, { fontFamily: familyFor('bodyMedium', rtl) }]}>
                {title}
              </Text>
              {closed ? (
                <Text variant="hint" style={align}>
                  {closed}
                </Text>
              ) : null}
            </View>
          </View>
          {children ? (
            <Fold open={selected}>
              <View style={[styles.more, rtl ? { paddingRight: INSET } : { paddingLeft: INSET }]}>{children}</View>
            </Fold>
          ) : null}
        </Animated.View>
      )}
    </Pressable>
  );
}

/** What stands for one, until the shop has said which there are. */
export function ChoiceGhost({ words }: { words: number }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  return (
    <View style={styles.card}>
      <View style={[styles.head, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <Skeleton style={styles.disc} />
        <Skeleton style={{ width: words, height: 13, borderRadius: 6 }} />
      </View>
    </View>
  );
}

const DISC = 38;
/** Where the words start: what is said after starts there too. */
const INSET = DISC + 12;

const useStyles = themed(({ C, Elevation }) => ({
  card: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: Radius.card, borderWidth: Border.selected, borderColor: C.card, backgroundColor: C.card, ...Elevation.resting },
  closed: { backgroundColor: 'transparent', borderColor: C.border, borderStyle: 'dashed', boxShadow: 'none', shadowOpacity: 0 },
  pressed: { backgroundColor: C.surfacePressed },
  head: { alignItems: 'center', gap: 12 },
  disc: { width: DISC, height: DISC, borderRadius: DISC / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  words: { flex: 1, minWidth: 0 },
  title: { fontSize: 15, lineHeight: 21 },
  more: { gap: Spacing.two, paddingTop: Spacing.two, paddingBottom: Spacing.one },
}));
