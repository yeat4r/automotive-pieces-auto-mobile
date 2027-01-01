import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Border, familyFor, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Chevron, Fold } from './fold';
import { Text } from './text';

/**
 * A section that opens (ui/fold).
 *
 * For what a customer needs sometimes and a phone cannot show all at once —
 * the description, the specification rows, the forty engines a filter is
 * listed for, the OE numbers. What decides the purchase (price, stock,
 * compatibility with *their* car, the button) is never in one of these.
 *
 * `summary` is the answer in one line when the section is closed — "Listée
 * pour 12 motorisations", "3 références" — so the customer can decide whether
 * it is worth opening without opening it.
 */
export function Accordion({ title, summary, initiallyOpen = false, children }: { title: string; summary?: string | null; initiallyOpen?: boolean; children: React.ReactNode }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View style={styles.section}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        // The web build reads only the aria prop.
        aria-expanded={open}
        accessibilityLabel={summary ? `${title}, ${summary}` : title}
        onPress={() => setOpen(!open)}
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
        <Chevron open={open} />
      </Pressable>
      <Fold open={open}>
        <View style={styles.body}>{children}</View>
      </Fold>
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
  body: {
    paddingBottom: Spacing.four,
    gap: Spacing.two,
  },
}));
