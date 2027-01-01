import { Feather } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { BottomSheet, SheetAction } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { PressScale } from '@/components/ui/press-scale';
import { Text } from '@/components/ui/text';
import { VehicleCard } from '@/components/ui/vehicle-card';
import { Border, familyFor, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';

import { CarKey } from '@/illustrations/car-key';
import { useI18n } from '@/i18n/provider';
import { useGarage, vehicleLabel, type SavedVehicle } from '@/store/garage';

/**
 * Mes véhicules — each car one compact row; tapping it makes it the car the
 * app answers for, and its "…" opens what else can be done with it (see its
 * parts, make it principal, remove it) in a sheet, so the list itself stays
 * a list. Removing asks first.
 *
 * There is no "modifier": a saved car is a make, a model and an engine the
 * shop lists, and changing any of them is choosing a different car.
 */
export default function VehiclesScreen() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const vehicles = useGarage((s) => s.vehicles);
  const active = useGarage((s) => s.active);
  const setActive = useGarage((s) => s.setActive);
  const remove = useGarage((s) => s.remove);
  const isFull = useGarage((s) => s.isFull);
  const [sheet, setSheet] = useState<SavedVehicle | null>(null);
  const [confirming, setConfirming] = useState(false);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const add = () => router.push('/garage/ajouter');
  const close = () => {
    setSheet(null);
    setConfirming(false);
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: t('look.myVehiclesTitle') }} />
      <View style={styles.column}>
        {vehicles.map((v) => (
          <VehicleCard
            key={v.engineId}
            vehicle={v}
            principal={v.engineId === active?.engineId}
            selected={v.engineId === active?.engineId}
            onPress={() => setActive(v.engineId)}
            onMore={() => setSheet(v)}
            compactArt
          />
        ))}

        {/* The next one, in the place it will take. */}
        {isFull() ? (
          <Text variant="hint" style={styles.centred}>
            {t('garage.full')}
          </Text>
        ) : (
          <PressScale accessibilityRole="button" accessibilityLabel={t('garage.add')} onPress={add} style={[styles.add, row]} pressedStyle={{ backgroundColor: C.surfacePressed }} scaleTo={0.985}>
            <View style={styles.key}>
              <CarKey size={62} />
            </View>
            <View style={styles.flex}>
              <Text style={[styles.addTitle, { fontFamily: familyFor('bodySemi', rtl), textAlign: rtl ? 'right' : 'left' }]}>{t('garage.add')}</Text>
              <Text variant="hint" style={{ textAlign: rtl ? 'right' : 'left' }}>
                {t('look.addAnotherWhy')}
              </Text>
            </View>
            <View style={styles.plus}>
              <Feather name="plus" size={20} color={C.text} />
            </View>
          </PressScale>
        )}
      </View>

      <BottomSheet visible={sheet !== null} onClose={close} title={vehicleLabel(sheet) ?? t('garage.options')}>
        {confirming ? (
          <View style={styles.sheet}>
            <Text variant="rowTitle">{t('garage.removeConfirmTitle')}</Text>
            <Text variant="body">{t('garage.removeConfirmBody')}</Text>
            <Button
              label={t('garage.remove')}
              variant="danger"
              onPress={() => {
                if (sheet) remove(sheet.engineId);
                const last = vehicles.length <= 1;
                close();
                if (last) router.back();
              }}
            />
            <Button label={t('garage.cancel')} variant="secondary" onPress={close} />
          </View>
        ) : (
          <>
            <SheetAction
              icon="check-circle"
              label={t('look.bento.parts')}
              onPress={() => {
                const engine = sheet?.engineId;
                close();
                if (engine) router.push({ pathname: '/pieces-compatibles', params: { engine } });
              }}
            />
            <SheetAction
              icon="info"
              label={t('look.act.info')}
              onPress={() => {
                const engine = sheet?.engineId;
                close();
                if (engine) router.push({ pathname: '/garage/vehicule/[engine]', params: { engine } });
              }}
            />
            {sheet && sheet.engineId !== active?.engineId ? (
              <SheetAction
                icon="star"
                label={t('look.act.principal')}
                onPress={() => {
                  if (sheet) setActive(sheet.engineId);
                  close();
                }}
              />
            ) : null}
            <SheetAction icon="trash-2" tone="danger" separated label={t('look.act.delete')} onPress={() => setConfirming(true)} />
          </>
        )}
      </BottomSheet>
    </ScrollView>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
  scroll: { paddingVertical: Spacing.three },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three, gap: Spacing.two },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  centred: { textAlign: 'center', paddingVertical: Spacing.three },
  add: { alignItems: 'center', gap: Spacing.three, minHeight: 96, padding: Spacing.three, borderRadius: Radius.card, borderWidth: Border.selected, borderStyle: 'dashed', borderColor: C.border },
  key: { width: 62, alignItems: 'center' },
  addTitle: { fontSize: 16, lineHeight: 22, color: C.text },
  plus: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, ...Elevation.resting },
  sheet: { gap: Spacing.three, paddingBottom: Spacing.two },
}));
