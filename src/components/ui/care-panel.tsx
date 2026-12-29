import { useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { familyFor, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { careDials, careDue, type CareDue, type VehicleCare } from '@/lib/care';
import { dialFace } from '@/lib/widget-faces';
import { dueText } from './care-due';
import { Dial } from './dial';
import { PressScale } from './press-scale';
import { Text } from './text';

const KINDS: CareDue['kind'][] = ['oil', 'inspection', 'insurance'];

/**
 * The car's dashboard: oil, inspection, insurance, side by side, each with
 * what is left of it — from the owner's own numbers (lib/care), never a
 * schedule the app assumed.
 *
 * Always the three of them. One the owner has not filled in is an empty dial
 * with a plus: it says what the app could keep an eye on, where a list that
 * was simply shorter said nothing at all.
 */
export function CarePanel({ care, onPress }: { care: VehicleCare | undefined; onPress?: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const { width } = useWindowDimensions();
  const dials = useMemo(() => careDials(care), [care]);
  const due = useMemo(() => careDue(care), [care]);
  const size = Math.min(92, Math.floor((Math.min(width, MaxContentWidth) - Spacing.three * 4) / 3) - 8);
  const said = due.length ? due.map((d) => dueText(t, d)).join('. ') : t('widget.careNone');

  const row = (
    <View style={[styles.row, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
      {KINDS.map((kind, i) => {
        const dial = dials.find((d) => d.kind === kind);
        const colour = dial?.tone === 'late' ? C.danger : dial ? C.text : C.textMuted;
        return (
          <View key={kind} style={styles.column} testID={`dial-${kind}`}>
            <Dial dial={dial ? dialFace(dial, t) : null} size={size} delay={120 + i * 90} ignition />
            {/* Three to a row whatever the text setting: "technique" is not broken for a point more. */}
            <Text grow={1.25} numberOfLines={2} style={[styles.label, { fontFamily: familyFor('bodySemi', rtl), color: colour }]}>
              {t(`dial.${kind}`)}
            </Text>
          </View>
        );
      })}
    </View>
  );
  return onPress ? (
    <PressScale accessibilityRole="button" accessibilityLabel={said} onPress={onPress} style={styles.card} pressedStyle={{ backgroundColor: C.surface }} scaleTo={0.98} testID="care-panel">
      {row}
    </PressScale>
  ) : (
    <View accessible accessibilityLabel={said} style={styles.card} testID="care-panel">
      {row}
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  card: { padding: Spacing.three, borderRadius: Radius.card, backgroundColor: C.card, ...Elevation.resting },
  row: { alignItems: 'flex-start', justifyContent: 'space-between' },
  column: { flex: 1, alignItems: 'center', gap: Spacing.one },
  label: { fontSize: 13, lineHeight: 17, textAlign: 'center' },
}));
