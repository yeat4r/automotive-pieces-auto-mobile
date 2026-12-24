import { StyleSheet, View } from 'react-native';

import type { DeliveryMethod, OrderStatus } from '@/api/orders';
import { familyFor, Radius, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { readyToCollect, statusWord } from '@/lib/order-status';
import { Text } from './text';

/**
 * An order's state as a small coloured pill: the word carries the meaning,
 * the colour only repeats it. Shared by "Mes commandes" and the staff screens.
 */
const TONE: Record<OrderStatus, { bg: ThemeColor; fg: ThemeColor; dot: ThemeColor }> = {
  PENDING: { bg: 'cautionSurface', fg: 'cautionText', dot: 'caution' },
  CONFIRMED: { bg: 'surface', fg: 'info', dot: 'info' },
  PREPARED: { bg: 'surface', fg: 'info', dot: 'info' },
  SHIPPED: { bg: 'surface', fg: 'info', dot: 'accent' },
  DELIVERED: { bg: 'successSurface', fg: 'success', dot: 'success' },
  CANCELLED: { bg: 'dangerSurface', fg: 'danger', dot: 'danger' },
};

export function StatusPill({ status, method }: { status: OrderStatus; method?: DeliveryMethod | null }) {
  const { C } = useTheme();
  const { t, rtl } = useI18n();
  // Ready at the counter is the customer's good news: green, like delivered.
  const tone = readyToCollect(status, method) ? TONE.DELIVERED : TONE[status];
  return (
    <View style={[styles.pill, { backgroundColor: C[tone.bg], flexDirection: rtl ? 'row-reverse' : 'row' }]}>
      <View style={[styles.dot, { backgroundColor: C[tone.dot] }]} />
      <Text style={{ fontFamily: familyFor('bodySemi', rtl), fontSize: 12, lineHeight: 16, color: C[tone.fg] }}>{t(statusWord(status, method))}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { alignSelf: 'flex-start', alignItems: 'center', gap: 6, borderRadius: Radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
