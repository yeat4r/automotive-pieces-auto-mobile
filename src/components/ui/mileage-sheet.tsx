import { useState } from 'react';
import { View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/provider';

import { formatDate, ltr } from '@/lib/format';
import { feel } from '@/lib/haptics';
import { track } from '@/services/analytics';
import { useVehicleCare } from '@/store/vehicle-care';
import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { FormField } from './form-field';

/**
 * Today's mileage, in one field. The oil's dial counts from it, and it is
 * the only one of the owner's numbers that changes every week: it does not
 * take the whole form to say it.
 */
export function MileageSheet({ engineId, visible, onClose }: { engineId: string; visible: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('car.mileage')} scrolls>
      <Ask key={String(visible)} engineId={engineId} onClose={onClose} />
    </BottomSheet>
  );
}

function Ask({ engineId, onClose }: { engineId: string; onClose: () => void }) {
  const { t, locale } = useI18n();
  const care = useVehicleCare((s) => s.byEngine[engineId]);
  const save = useVehicleCare((s) => s.set);
  const [text, setText] = useState('');
  const km = Number(text.replace(/\D/g, ''));
  const last = care?.mileageKm;
  const known = last != null ? t('car.lastReading', { km: ltr(`${new Intl.NumberFormat('fr-FR').format(last)} km`), date: care?.mileageAt ? formatDate(care.mileageAt, locale) : '' }).replace(/[ ,،]+$/, '') : null;
  const done = () => {
    if (!km) return;
    save(engineId, { mileageKm: km, mileageAt: new Date().toISOString() });
    track('maintenance_saved', { engineId, fields: 1, remind: Boolean(care?.remind) });
    feel.done();
    onClose();
  };
  return (
    <View style={{ paddingTop: Spacing.two, gap: Spacing.three }}>
      <FormField
        label={t('car.mileageNow')}
        value={text}
        onChangeText={setText}
        keyboardType="number-pad"
        maxLength={7}
        ltr
        autoFocus
        placeholder={last != null ? String(last) : '120000'}
        // Allowed all the same: the last one may have been the mistake.
        hint={last != null && km > 0 && text.length >= String(last).length && km < last ? t('car.lessThanLast') : known}
        returnKeyType="done"
        onSubmitEditing={done}
      />
      <Button label={t('car.save')} onPress={done} disabled={!km} />
    </View>
  );
}
