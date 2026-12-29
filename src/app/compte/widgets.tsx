import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Easing, useSharedValue, withTiming } from 'react-native-reanimated';

import { Arrive } from '@/components/arrive';
import { PressScale } from '@/components/ui/press-scale';
import { Segmented } from '@/components/ui/segmented';
import { Text } from '@/components/ui/text';
import { WidgetPreview } from '@/components/ui/widget-preview';
import { Brand, familyFor, MaxContentWidth, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { timed } from '@/lib/motion';
import { useGarage } from '@/store/garage';
import { useLiveOrders } from '@/store/live-orders';
import { useOrders } from '@/store/orders';
import { useVehicleCare } from '@/store/vehicle-care';
import { BoardWidget, CarWidget, OrderWidget, QuickWidget } from '@/widgets/faces';
import { facesNow } from '@/widgets/faces-now';
import { host } from '@/widgets/host';
import type { Faces, WidgetName } from '@/widgets/platform';

/** The evening road, as a phone's wallpaper: a widget is looked at on a picture, not on a page. */
const WALL = require('@/assets/images/garage-road.webp');
const WALL_NIGHT = require('@/assets/images/garage-road-hills-night.webp');

const SIZES = ['small', 'medium', 'large'] as const;
type SizeKey = (typeof SIZES)[number];
const GAP = 14;

const NAMES: Record<WidgetName, DictKey> = { OrderWidget: 'widget.order', CarWidget: 'widget.car', QuickWidget: 'widget.quick', BoardWidget: 'widget.board' };
/** Which are shown at each size, and which of them Android would place at that size (app.config.ts). */
const SHOWN: Record<SizeKey, { name: WidgetName; pins?: boolean }[]> = {
  small: [{ name: 'OrderWidget' }, { name: 'CarWidget', pins: true }],
  medium: [{ name: 'OrderWidget', pins: true }, { name: 'CarWidget' }, { name: 'QuickWidget', pins: true }],
  large: [{ name: 'BoardWidget', pins: true }],
};

/**
 * Widgets — as they will look on this customer's own home screen: on a
 * wallpaper, in the three sizes, with their order, their car, their language.
 *
 * Android lets an app ask for one to be placed, so it has its button there.
 * iOS leaves that to the owner of the phone, so there it is three steps.
 */
export default function WidgetsScreen() {
  const { C, dark } = useTheme();
  const styles = useStyles();
  const { t, rtl, locale } = useI18n();
  const { width } = useWindowDimensions();
  const [faces, setFaces] = useState<Faces | null>(null);
  const [size, setSize] = useState<SizeKey>('medium');
  // They come up again with each size.
  const come = useSharedValue(0);
  useEffect(() => {
    come.set(0);
    come.set(withTiming(1, timed(900, Easing.linear)));
  }, [come, size]);
  // Whatever a widget is drawn from, so the preview moves when it would.
  const orders = useOrders((s) => s.orders);
  const live = useLiveOrders((s) => s.byRef);
  const active = useGarage((s) => s.active);
  const care = useVehicleCare((s) => s.byEngine);
  useEffect(() => {
    let gone = false;
    void facesNow(locale).then((f) => !gone && setFaces(f));
    return () => {
      gone = true;
    };
  }, [locale, orders, live, active, care]);

  const wide = Math.min(Math.min(width, MaxContentWidth) - Spacing.three * 2 - GAP * 2, 340);
  const half = Math.floor((wide - GAP) / 2);
  const box = size === 'small' ? { width: half, height: half } : size === 'medium' ? { width: wide, height: 158 } : { width: wide, height: Math.max(352, Math.round(wide * 1.14)) };
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const ground = dark ? ('dark' as const) : ('light' as const);
  const steps: DictKey[] = ['widget.step1', Platform.OS === 'android' ? 'widget.step2Android' : 'widget.step2Ios', 'widget.step3'];

  const draw = (name: WidgetName, f: Faces) =>
    name === 'OrderWidget' ? (
      <OrderWidget face={f.order[0].props} ground={ground} {...box} />
    ) : name === 'CarWidget' ? (
      <CarWidget face={f.car[0].props} ground={ground} {...box} />
    ) : name === 'QuickWidget' ? (
      <QuickWidget face={f.quick} ground={ground} {...box} />
    ) : (
      <BoardWidget face={f.board[0].props} ground={ground} {...box} />
    );

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: t('widget.title') }} />
      <View style={styles.column}>
        <Segmented options={SIZES.map((key) => ({ key, label: t(`widget.size.${key}`) }))} value={size} onChange={setSize} testID="widget-size" />

        <View style={styles.phone}>
          <Image source={dark ? WALL_NIGHT : WALL} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={size === 'small' ? 'top left' : 'left'} accessibilityIgnoresInvertColors />
          <View style={[StyleSheet.absoluteFill, styles.dusk]} />
          {faces ? (
            <View key={size} style={[styles.home, row]}>
              {SHOWN[size].map(({ name, pins }, i) => (
                <Arrive key={name} by={come} order={i}>
                  <View style={{ width: box.width, gap: 6 }}>
                    <View style={[styles.card, box]} testID={`widget-${name}`}>
                      <WidgetPreview {...box}>{draw(name, faces)}</WidgetPreview>
                    </View>
                    <Text style={[styles.caption, { fontFamily: familyFor('bodySemi', rtl) }]} numberOfLines={1}>
                      {t(NAMES[name])}
                    </Text>
                    {pins && host.canPin ? (
                      <PressScale accessibilityRole="button" accessibilityLabel={`${t('widget.add')}, ${t(NAMES[name])}`} onPress={() => void host.pin(name)} style={[styles.pin, row]} pressedStyle={{ backgroundColor: Brand.gold600 }}>
                        <Feather name="plus" size={18} color={Brand.navy950} />
                        <Text style={[styles.pinText, { fontFamily: familyFor('bodySemi', rtl) }]} numberOfLines={1}>
                          {t('widget.add')}
                        </Text>
                      </PressScale>
                    ) : null}
                  </View>
                </Arrive>
              ))}
            </View>
          ) : (
            <View style={{ height: 400 }} />
          )}
        </View>

        <Text style={[styles.title, align, { fontFamily: familyFor('heading', rtl) }]}>{t('widget.how')}</Text>
        {!host.available ? (
          <Text variant="body" tone={C.textMuted} style={align}>
            {t('widget.needsBuild')}
          </Text>
        ) : null}
        <View style={styles.steps}>
          {steps.map((key, i) => (
            <View key={key} style={[styles.step, row, i > 0 && styles.rule]}>
              <View style={styles.number}>
                <Text style={[styles.numberText, { fontFamily: familyFor('headingStrong', false) }]}>{i + 1}</Text>
              </View>
              <Text variant="body" tone={C.text} style={[styles.flex, align]}>
                {t(key)}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
  scroll: { paddingBottom: Spacing.six },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: Spacing.three },
  flex: { flex: 1 },
  phone: { borderRadius: 36, overflow: 'hidden', backgroundColor: C.deep },
  // Enough for white words on any part of the picture.
  dusk: { backgroundColor: 'rgba(8,22,51,0.28)' },
  home: { flexWrap: 'wrap', justifyContent: 'center', gap: GAP, paddingHorizontal: GAP, paddingTop: 22, paddingBottom: 20 },
  card: { borderRadius: 24, overflow: 'hidden' },
  caption: { fontSize: 12, lineHeight: 16, color: Brand.white, textAlign: 'center' },
  pin: { minHeight: Tap.min, alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: Radius.pill, paddingHorizontal: Spacing.three, backgroundColor: Brand.gold500 },
  pinText: { fontSize: 14, lineHeight: 19, color: Brand.navy950, flexShrink: 1 },
  title: { fontSize: 20, lineHeight: 26, color: C.text, marginTop: Spacing.two },
  steps: { borderRadius: Radius.card, backgroundColor: C.card, paddingHorizontal: Spacing.three, ...Elevation.resting },
  step: { alignItems: 'center', gap: 12, minHeight: 58, paddingVertical: 10 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  number: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontSize: 14, lineHeight: 18, color: C.onInk },
}));
