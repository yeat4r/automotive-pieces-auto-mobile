import { Feather } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Border, familyFor, IconSize, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Spring } from '@/lib/motion';
import { Text } from './text';

/** Not measured yet: as tall as it is. */
const UNKNOWN = -1;

/**
 * A section that opens.
 *
 * For what a customer needs sometimes and a phone cannot show all at once —
 * the description, the specification rows, the forty engines a filter is
 * listed for, the OE numbers. What decides the purchase (price, stock,
 * compatibility with *their* car, the button) is never in one of these.
 *
 * `summary` is the answer in one line when the section is closed — "Listée
 * pour 12 motorisations", "3 références" — so the customer can decide whether
 * it is worth opening without opening it.
 *
 * It opens on a spring, and what is under it makes room as it does. The
 * content is laid out at its full height from the first frame inside a window
 * that grows over it, so nothing reflows on the way and the last line is
 * never cut: if the content grows once open, so does the window. Pressed
 * again half way, it turns round from where it is.
 */
export function Accordion({ title, summary, initiallyOpen = false, children }: { title: string; summary?: string | null; initiallyOpen?: boolean; children: React.ReactNode }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const [open, setOpen] = useState(initiallyOpen);
  // There while it is open and until it has finished closing.
  const [there, setThere] = useState(initiallyOpen);
  const share = useSharedValue(initiallyOpen ? 1 : 0);
  const tall = useSharedValue(initiallyOpen ? UNKNOWN : 0);

  const gone = useCallback(() => {
    setThere(false);
    tall.set(0);
  }, [tall]);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) setThere(true);
    share.set(
      withSpring(next ? 1 : 0, next ? Spring.smooth : Spring.leave, (done) => {
        if (done && !next) runOnJS(gone)();
      }),
    );
  };

  // A row with a chevron that turns down as it opens — the reference's
  // "Description ›" list, rather than a drop-down arrow.
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${share.get() * (rtl ? -90 : 90)}deg` }] }));
  const window = useAnimatedStyle(() => ({ height: tall.get() === UNKNOWN ? 'auto' : tall.get() * share.get(), opacity: Math.min(1, share.get() * 1.4) }));

  return (
    <View style={styles.section}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        // The web build reads only the aria prop.
        aria-expanded={open}
        accessibilityLabel={summary ? `${title}, ${summary}` : title}
        onPress={toggle}
        style={({ pressed }) => [styles.header, { flexDirection: rtl ? 'row-reverse' : 'row' }, pressed && styles.pressed]}
      >
        <View style={styles.titles}>
          <Text variant="body" tone={C.text} style={{ fontFamily: familyFor('bodySemi', rtl) }}>
            {title}
          </Text>
          {summary && !open ? (
            <Text variant="hint" numberOfLines={1}>
              {summary}
            </Text>
          ) : null}
        </View>
        <Animated.View style={chevron}>
          <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={IconSize.large} color={C.textMuted} />
        </Animated.View>
      </Pressable>
      {there ? (
        <Animated.View style={[styles.window, window]}>
          <View style={styles.body} onLayout={(e) => tall.set(e.nativeEvent.layout.height)}>
            {children}
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  section: {
    borderTopWidth: Border.hairline,
    borderTopColor: C.border,
  },
  header: {
    minHeight: Tap.primary + Spacing.one,
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  window: { overflow: 'hidden' },
  body: {
    paddingBottom: Spacing.four,
    gap: Spacing.two,
  },
}));
