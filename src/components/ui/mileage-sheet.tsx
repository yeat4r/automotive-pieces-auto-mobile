import { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import { useSharedValue, withSpring } from 'react-native-reanimated';

import { Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { formatDate, ltr } from '@/lib/format';
import { feel } from '@/lib/haptics';
import { Spring } from '@/lib/motion';
import { track } from '@/services/analytics';
import { useVehicleCare } from '@/store/vehicle-care';
import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { MOST_KM, Odometer, WHEELS } from './odometer';
import { Ruler } from './ruler';
import { Text } from './text';
import { TextLink } from './text-link';

/** One mark of the rule, in kilometres. */
const MARK_KM = 100;
const spaced = (n: number) => ltr(`${new Intl.NumberFormat('fr-FR').format(n)} km`);

/**
 * Today's mileage, on the car's own counter. The oil's dial counts from it,
 * and it is the only one of the owner's numbers that changes every week: it
 * does not take the whole form to say it.
 *
 * With a last reading to start from, the new one is a little further on, and
 * a rule is pulled to it; the first time there is nothing to pull from, and
 * it is typed. It can always be typed: the counter is the field.
 */
export function MileageSheet({ engineId, visible, onClose }: { engineId: string; visible: boolean; onClose: () => void }) {
  const { t } = useI18n();
  // Asked afresh each time it opens, and left as it is while it closes.
  const [was, setWas] = useState(visible);
  const [round, setRound] = useState(0);
  if (visible !== was) {
    setWas(visible);
    if (visible) setRound(round + 1);
  }
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('car.mileage')} scrolls>
      <Ask key={round} engineId={engineId} onClose={onClose} />
    </BottomSheet>
  );
}

function Ask({ engineId, onClose }: { engineId: string; onClose: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, locale } = useI18n();
  // As it was when this was asked: once saved, the new reading is the page's to show, not this sheet's on its way down.
  const [care] = useState(() => useVehicleCare.getState().byEngine[engineId]);
  const save = useVehicleCare((s) => s.set);
  const last = care?.mileageKm ?? null;
  const [km, setKm] = useState(last ?? 0);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const field = useRef<TextInputInstance>(null);
  const shown = useSharedValue(last ?? 0);

  const type = (v: string) => {
    const next = v.replace(/\D/g, '').slice(-WHEELS);
    setText(next);
    setKm(Number(next));
    shown.set(withSpring(Number(next), Spring.snappy));
  };
  const done = () => {
    if (!km) return;
    save(engineId, { mileageKm: km, mileageAt: new Date().toISOString() });
    track('maintenance_saved', { engineId, fields: 1, remind: Boolean(care?.remind) });
    feel.done();
    onClose();
  };
  const date = care?.mileageAt ? formatDate(care.mileageAt, locale) : '';
  const since = last === null ? 0 : km - last;
  // Allowed all the same when it is less: the last one may have been the mistake.
  const less = last !== null && since < 0 && (!typing || text.length >= String(last).length);
  const said = last === null ? t('car.mileageNow') : less ? t('car.lessThanLast') : since > 0 ? t('car.kmSince', { km: spaced(since), date }) : t('car.lastReading', { km: spaced(last), date }).replace(/[ ,،]+$/, '');
  return (
    <View style={styles.root}>
      <View style={styles.counter}>
        <Pressable onPress={() => field.current?.focus()} accessible={false} style={styles.face}>
          <Odometer km={shown} />
          <TextInput
            ref={field}
            accessibilityLabel={t('car.mileageNow')}
            value={typing ? text : km ? String(km) : ''}
            onChangeText={type}
            onFocus={() => {
              setTyping(true);
              // Typed afresh, as it is read off the dashboard.
              setText('');
            }}
            onBlur={() => setTyping(false)}
            keyboardType="number-pad"
            autoFocus={last === null}
            caretHidden
            selectionColor="transparent"
            returnKeyType="done"
            onSubmitEditing={done}
            style={styles.input}
            testID="mileage-field"
          />
        </Pressable>
        <Text variant="hint" tone={less ? C.cautionText : C.textMuted} style={styles.said} accessibilityLiveRegion="polite">
          {said}
        </Text>
      </View>
      {last !== null ? (
        <View>
          <Ruler
            value={shown}
            step={MARK_KM}
            most={MOST_KM}
            from={last}
            onMove={(n) => {
              field.current?.blur();
              setKm(n);
            }}
          />
          <TextLink label={t('car.mileageType')} onPress={() => field.current?.focus()} style={styles.type} />
        </View>
      ) : null}
      <Button label={t('car.save')} onPress={done} disabled={!km || km === last} />
    </View>
  );
}

const useStyles = themed(() => ({
  root: { paddingTop: Spacing.three, gap: Spacing.three },
  counter: { alignItems: 'center', gap: 12 },
  face: { borderRadius: 12 },
  said: { textAlign: 'center', fontSize: 13, lineHeight: 18 },
  type: { alignSelf: 'center' },
  // Over the counter: there for the phone and for a finger, and not for the eye.
  input: {
    ...StyleSheet.absoluteFill,
    color: 'transparent',
    backgroundColor: 'transparent',
    fontSize: Platform.OS === 'web' ? 16 : 2,
    textAlign: 'right',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', caretColor: 'transparent' } as object) : {}),
  },
}));
