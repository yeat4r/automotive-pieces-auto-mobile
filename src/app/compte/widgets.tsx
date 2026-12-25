import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { WidgetPreview } from '@/components/ui/widget-preview';
import { familyFor, MaxContentWidth, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { useGarage } from '@/store/garage';
import { useLiveOrders } from '@/store/live-orders';
import { useOrders } from '@/store/orders';
import { useVehicleCare } from '@/store/vehicle-care';
import { CarWidget, OrderWidget, QuickWidget } from '@/widgets/faces';
import { facesNow } from '@/widgets/faces-now';
import { host } from '@/widgets/host';
import type { Faces, WidgetName } from '@/widgets/platform';

const TALL = 158;

/**
 * Widgets — the three of them, as they will look on this customer's own
 * home screen: with their order, their car, their language.
 *
 * Android lets an app ask for one to be placed, so each has its button
 * there. iOS leaves that to the owner of the phone, so there it is one line
 * on where to press.
 */
export default function WidgetsScreen() {
  const { C, dark } = useTheme();
  const styles = useStyles();
  const { t, rtl, locale } = useI18n();
  const { width } = useWindowDimensions();
  const [faces, setFaces] = useState<Faces | null>(null);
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

  const wide = Math.min(Math.min(width, MaxContentWidth) - Spacing.three * 2, 360);
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const how = Platform.OS === 'ios' ? 'widget.howIos' : 'widget.howAndroid';

  const shown: { name: WidgetName; title: string; preview: (f: Faces) => React.ReactElement }[] = [
    { name: 'OrderWidget', title: t('widget.order'), preview: (f) => <OrderWidget face={f.order[0].props} ground={dark ? 'dark' : 'light'} width={wide} height={TALL} /> },
    { name: 'CarWidget', title: t('widget.car'), preview: (f) => <CarWidget face={f.car[0].props} ground={dark ? 'dark' : 'light'} width={wide} height={TALL} /> },
    { name: 'QuickWidget', title: t('widget.quick'), preview: (f) => <QuickWidget face={f.quick} ground={dark ? 'dark' : 'light'} width={wide} height={TALL} /> },
  ];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: t('widget.title') }} />
      <View style={styles.column}>
        <Text variant="body" tone={C.textMuted} style={align}>
          {t(host.available ? how : 'widget.needsBuild')}
        </Text>
        {faces
          ? shown.map(({ name, title, preview }) => (
              <View key={name} style={styles.block}>
                <Text style={[styles.title, align, { fontFamily: familyFor('heading', rtl) }]}>{title}</Text>
                <View style={[styles.card, { width: wide, height: TALL }]} testID={`widget-${name}`}>
                  <WidgetPreview width={wide} height={TALL}>
                    {preview(faces)}
                  </WidgetPreview>
                </View>
                {host.canPin ? <Button label={t('widget.add')} variant="secondary" icon="plus" onPress={() => void host.pin(name)} style={{ width: wide }} /> : null}
              </View>
            ))
          : null}
      </View>
    </ScrollView>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
  scroll: { paddingBottom: Spacing.six },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: Spacing.four },
  block: { gap: 12 },
  title: { fontSize: 17, lineHeight: 22, color: C.text },
  card: { alignSelf: 'center', borderRadius: 24, backgroundColor: C.card, ...Elevation.lifted },
}));
