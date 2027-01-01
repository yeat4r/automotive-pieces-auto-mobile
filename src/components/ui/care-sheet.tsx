import { useState } from 'react';
import { Switch, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { careDue, maskDate, parseDate, showDate, type CareDue, type VehicleCare } from '@/lib/care';
import { feel } from '@/lib/haptics';
import { keepCare } from '@/services/care';
import { remindersAvailable } from '@/services/notifications';
import type { SavedVehicle } from '@/store/garage';
import { useToast } from '@/store/toast';
import { useVehicleCare } from '@/store/vehicle-care';
import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { dueText } from './care-due';
import { FormField } from './form-field';
import { Text } from './text';

/**
 * One dial's own numbers, asked for where the dial is: the three the oil is
 * counted from, or a date and whether to be reminded of it. The car's page
 * has them all in one form; from the garage that was a page, a scroll and
 * the right field to find, for one date.
 */
export function CareSheet({ vehicle, kind, onClose }: { vehicle: SavedVehicle; kind: CareDue['kind'] | null; onClose: () => void }) {
  const { t } = useI18n();
  // What it asks stays on it while it goes down.
  const [last, setLast] = useState<CareDue['kind']>(kind ?? 'oil');
  const [times, setTimes] = useState(0);
  if (kind && kind !== last) setLast(kind);
  const [open, setOpen] = useState(false);
  if (open !== Boolean(kind)) {
    setOpen(Boolean(kind));
    if (kind) setTimes(times + 1);
  }
  return (
    <BottomSheet visible={kind !== null} onClose={onClose} title={t(`dial.${last}`)} scrolls>
      <Ask key={`${last}-${times}`} vehicle={vehicle} kind={last} onClose={onClose} />
    </BottomSheet>
  );
}

const digits = (s: string) => {
  const d = s.replace(/\D/g, '');
  return d ? Number(d) : undefined;
};

function Ask({ vehicle, kind, onClose }: { vehicle: SavedVehicle; kind: CareDue['kind']; onClose: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const toast = useToast((s) => s.show);
  // As it was when this was asked: what is saved is the dial's to show, not this sheet's on its way down.
  const [care] = useState(() => useVehicleCare.getState().byEngine[vehicle.engineId]);
  const said = (n?: number) => (n == null ? '' : String(n));
  const [mileage, setMileage] = useState(said(care?.mileageKm));
  const [oilKm, setOilKm] = useState(said(care?.oilChangeKm));
  const [every, setEvery] = useState(said(care?.oilIntervalKm));
  const known = kind === 'inspection' ? care?.inspectionDue : kind === 'insurance' ? care?.insuranceDue : undefined;
  const [date, setDate] = useState(showDate(known));
  // Being reminded is what a date is given for: offered as yes, and the phone asks before the first one.
  const [remind, setRemind] = useState(care?.remind ?? true);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  const oil = kind === 'oil';
  const day = parseDate(date);
  const bad = !oil && date.trim() !== '' && !day;
  const km = digits(mileage);
  const patch: Partial<VehicleCare> = oil
    ? { mileageKm: km, mileageAt: km !== care?.mileageKm ? new Date().toISOString() : care?.mileageAt, oilChangeKm: digits(oilKm), oilIntervalKm: digits(every) }
    : { [kind === 'inspection' ? 'inspectionDue' : 'insuranceDue']: day ?? undefined, remind };
  // What the dial will say, as soon as there is enough to say it.
  const due = careDue(patch as VehicleCare).find((d) => d.kind === kind);
  // Nothing on it and nothing known before: there is nothing to keep. Emptying what was known is a change.
  const nothing = oil ? !mileage && !oilKm && !every && care?.mileageKm == null && care?.oilChangeKm == null && care?.oilIntervalKm == null : !date && !known;

  const save = async () => {
    setTouched(true);
    if (bad || busy) return;
    setBusy(true);
    try {
      const kept = await keepCare(vehicle, patch, t);
      feel.done();
      toast({ message: kept === 'denied' ? t('notify.denied') : kept === 'reminding' ? `${t('car.saved')} · ${t('car.remind.set')}` : t('car.saved'), tone: kept === 'denied' ? 'neutral' : 'success' });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.form}>
      {oil ? (
        <>
          <FormField label={t('car.mileage')} value={mileage} onChangeText={setMileage} keyboardType="number-pad" maxLength={7} ltr placeholder="120000" />
          <FormField label={t('car.oilKm')} value={oilKm} onChangeText={setOilKm} keyboardType="number-pad" maxLength={7} ltr placeholder="110000" />
          <FormField label={t('car.oilInterval')} value={every} onChangeText={setEvery} keyboardType="number-pad" maxLength={6} ltr placeholder="10000" hint={due ? dueText(t, due) : t('car.oilIntervalHint')} />
        </>
      ) : (
        <>
          <FormField
            label={t(kind === 'inspection' ? 'car.inspection' : 'car.insurance')}
            value={date}
            onChangeText={(v) => setDate(maskDate(v))}
            placeholder={t('car.datePlaceholder')}
            keyboardType="number-pad"
            maxLength={10}
            ltr
            autoFocus={!known}
            error={(touched || date.length === 10) && bad ? t('car.badDate') : null}
            hint={due ? dueText(t, due) : null}
            onSubmitEditing={() => void save()}
          />
          {remindersAvailable ? (
            <View style={[styles.remind, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <View style={styles.flex}>
                <Text variant="body" tone={C.text} style={{ textAlign: rtl ? 'right' : 'left' }}>
                  {t('car.remind.label')}
                </Text>
                <Text variant="hint" style={{ textAlign: rtl ? 'right' : 'left' }}>
                  {t('car.remind.hint')}
                </Text>
              </View>
              <Switch value={remind} onValueChange={setRemind} accessibilityLabel={t('car.remind.label')} />
            </View>
          ) : null}
        </>
      )}
      <Button label={t('car.save')} onPress={() => void save()} loading={busy} disabled={nothing} />
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  form: { paddingTop: Spacing.two, gap: Spacing.three },
  remind: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.two, borderTopWidth: 1, borderTopColor: C.surface },
  flex: { flex: 1, minWidth: 0, gap: 2 },
}));
