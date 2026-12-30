import type { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { familyFor, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { careDials, careDue, type CareDue, type VehicleCare } from '@/lib/care';
import { dialFace, dialUntil } from '@/lib/widget-faces';
import type { SavedVehicle } from '@/store/garage';
import { dueText } from './care-due';
import { CareSheet } from './care-sheet';
import { Dial } from './dial';
import { PressScale } from './press-scale';
import { Text } from './text';

const KINDS: { kind: CareDue['kind']; icon: React.ComponentProps<typeof Feather>['name'] }[] = [
  { kind: 'oil', icon: 'droplet' },
  { kind: 'inspection', icon: 'clipboard' },
  { kind: 'insurance', icon: 'shield' },
];

/**
 * The car's dashboard: oil, inspection, insurance, side by side, each with
 * what is left of it and what it counts to — from the owner's own numbers
 * (lib/care), never a schedule the app assumed.
 *
 * Always the three of them. One the owner has not filled in is a dial at
 * rest, with what it would count drawn in it: it says what the app could keep
 * an eye on, where a list that was simply shorter said nothing at all.
 *
 * Each is a button on its own numbers (care-sheet).
 */
export function CarePanel({ vehicle, care }: { vehicle: SavedVehicle; care: VehicleCare | undefined }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl, locale } = useI18n();
  const { width } = useWindowDimensions();
  const [asking, setAsking] = useState<CareDue['kind'] | null>(null);
  const dials = careDials(care);
  const due = careDue(care);
  const size = Math.min(92, Math.floor((Math.min(width, MaxContentWidth) - Spacing.three * 4) / 3) - 8);

  return (
    <View style={[styles.card, { flexDirection: rtl ? 'row-reverse' : 'row' }]} testID="care-panel">
      {KINDS.map(({ kind, icon }, i) => {
        const dial = dials.find((d) => d.kind === kind);
        const falls = due.find((d) => d.kind === kind);
        const until = dial ? dialUntil(kind, care, t, locale) : '';
        return (
          <PressScale
            key={kind}
            accessibilityRole="button"
            accessibilityLabel={falls ? dueText(t, falls) : `${t(`dial.${kind}`)}, ${t('look.add')}`}
            onPress={() => setAsking(kind)}
            style={styles.column}
            pressedStyle={styles.pressed}
            scaleTo={0.94}
            testID={`dial-${kind}`}
          >
            <Dial dial={dial ? dialFace(dial, t) : null} icon={icon} size={size} delay={120 + i * 90} ignition />
            {/* Three to a row whatever the text setting: "technique" is not broken for a point more. */}
            <Text grow={1.25} numberOfLines={2} style={[styles.label, { fontFamily: familyFor('bodySemi', rtl), color: dial?.tone === 'late' ? C.danger : C.text }]}>
              {t(`dial.${kind}`)}
            </Text>
            {until ? (
              <Text variant="hint" grow={1.25} style={styles.until}>
                {until}
              </Text>
            ) : null}
          </PressScale>
        );
      })}
      <CareSheet vehicle={vehicle} kind={asking} onClose={() => setAsking(null)} />
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  card: { alignItems: 'stretch', padding: Spacing.two, borderRadius: Radius.card, backgroundColor: C.card, ...Elevation.resting },
  column: { flex: 1, alignItems: 'center', gap: Spacing.one, paddingVertical: Spacing.two, borderRadius: 14 },
  pressed: { backgroundColor: C.surface },
  label: { fontSize: 13, lineHeight: 17, textAlign: 'center' },
  until: { textAlign: 'center' },
}));
