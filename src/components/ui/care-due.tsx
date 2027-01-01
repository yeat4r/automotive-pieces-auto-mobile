import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';

import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { careDials, careDue, isSoon, type CareDue } from '@/lib/care';
import { dialFace } from '@/lib/widget-faces';
import { track } from '@/services/analytics';
import { useGarage } from '@/store/garage';
import { useVehicleCare } from '@/store/vehicle-care';
import { Dial } from './dial';
import { Fold } from './fold';
import { Text } from './text';

type T = ReturnType<typeof useI18n>['t'];

/** The sentence for one due item — the same on the home strip and the vehicle screen. */
export function dueText(t: T, due: CareDue): string {
  return due.kind === 'oil'
    ? t(due.overdue ? 'car.due.oilLate' : 'car.due.oil', { km: due.km.toLocaleString('fr-FR') })
    : due.kind === 'inspection'
      ? t(due.overdue ? 'car.due.inspectionLate' : 'car.due.inspection', { days: due.days })
      : t(due.overdue ? 'car.due.insuranceLate' : 'car.due.insurance', { days: due.days });
}

/**
 * One card on the home screen when the main car has something coming up: its
 * dial, as on the car's own dashboard (care-panel), with the figure in it,
 * and beside it what it counts — from the dates and mileage its owner
 * entered, never a schedule the app assumed. A screen reader is told the
 * whole sentence. Nothing entered, or nothing close: nothing shown.
 */
export function CareDueStrip() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const active = useGarage((s) => s.active);
  const care = useVehicleCare((s) => (active ? s.byEngine[active.engineId] : undefined));
  const soon = careDue(care).filter(isSoon);
  const shown = active && soon.length ? `${active.engineId}|${soon[0].kind}|${soon[0].overdue ? 1 : 0}` : null;
  useEffect(() => {
    if (!shown) return;
    const [engineId, kind, overdue] = shown.split('|');
    track('reminder_shown', { engineId, kind, overdue: overdue === '1' });
  }, [shown]);
  if (!active || soon.length === 0) return <Fold open={false}>{null}</Fold>;
  const first = soon[0];
  const dial = careDials(care).find((d) => d.kind === first.kind);
  return (
    <Fold open>
      <View style={styles.column}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${active.makeName} ${active.modelName}, ${soon.map((d) => dueText(t, d)).join(', ')}`}
          onPress={() => {
            track('reminder_tapped', { engineId: active.engineId, kind: first.kind, overdue: Boolean(first.overdue) });
            router.push({ pathname: '/garage/vehicule/[engine]', params: { engine: active.engineId } });
          }}
          style={({ pressed }) => [styles.strip, { flexDirection: rtl ? 'row-reverse' : 'row' }, pressed && styles.pressed]}
          testID="care-strip"
        >
          {dial ? <Dial dial={dialFace(dial, t)} size={62} /> : null}
          <View style={styles.flex}>
            <Text variant="hint">{`${active.makeName} ${active.modelName}`}</Text>
            <Text variant="body" tone={first.overdue ? C.danger : C.text} style={{ textAlign: rtl ? 'right' : 'left' }}>
              {soon.length > 1 ? `${t(`dial.${first.kind}`)} · +${soon.length - 1}` : t(`dial.${first.kind}`)}
            </Text>
          </View>
          <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={18} color={C.textMuted} />
        </Pressable>
      </View>
    </Fold>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three, paddingTop: Spacing.three },
  strip: { alignItems: 'center', gap: Spacing.three, paddingVertical: 12, paddingHorizontal: Spacing.three, borderRadius: Radius.card, backgroundColor: C.card, ...Elevation.resting },
  pressed: { backgroundColor: C.surface },
  flex: { flex: 1, gap: 2 },
}));
