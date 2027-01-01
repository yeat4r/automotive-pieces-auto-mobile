import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { familyFor, IconSize, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { orderFace } from '@/lib/widget-faces';
import { useAccount } from '@/store/account';
import { useLiveOrders } from '@/store/live-orders';
import { useOrders } from '@/store/orders';
import { DayLeaf } from './day-leaf';
import { Fold } from './fold';
import { OrderRoad } from './order-road';
import { PressScale } from './press-scale';
import { Text } from './text';

/**
 * The order on its way, at the top of Accueil while there is one: its
 * state, the day it should arrive, and where it is on the road. The first
 * thing a customer who is waiting opens the app to see.
 *
 * Drawn from the last thing the shop said about it (store/live-orders); an
 * order nobody has heard about yet, or none at all, shows nothing. It makes
 * room for itself when it comes, and closes up once it is delivered.
 */
export function LiveOrderCard() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl, locale } = useI18n();
  const router = useRouter();
  const signedIn = useAccount((s) => s.status) !== 'guest';
  const orders = useOrders((s) => s.orders);
  const live = useLiveOrders((s) => s.byRef);
  const face = orderFace({ orders, live, t, locale });
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  if (!signedIn || !face.on) return <Fold open={false}>{null}</Fold>;
  const arrived = face.step === face.steps - 1;
  return (
    <Fold open>
      <View style={styles.column}>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={[face.title, face.status, face.line].filter(Boolean).join(', ')}
          onPress={() => router.push({ pathname: '/suivi/[ref]', params: { ref: face.ref } })}
          style={styles.card}
          pressedStyle={{ backgroundColor: C.surfacePressed }}
          scaleTo={0.98}
          testID="home-order"
        >
          <View style={[row, styles.head]}>
            <View style={styles.flex}>
              <Text style={[styles.status, align, { fontFamily: familyFor('heading', rtl) }]} numberOfLines={1}>
                {face.status}
              </Text>
              <Text style={[styles.line, align, { fontFamily: familyFor('bodyMedium', rtl) }, face.late && { color: C.danger }]} numberOfLines={1}>
                {face.line}
              </Text>
            </View>
            {face.leafDay ? <DayLeaf top={face.leafTop} day={face.leafDay} foot={face.leafFoot} /> : <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={IconSize.large} color={C.text} />}
          </View>
          <OrderRoad step={face.step} steps={face.steps} icon={arrived ? 'check' : 'truck'} />
        </PressScale>
      </View>
    </Fold>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three, paddingBottom: Spacing.three },
  card: { gap: Spacing.two, padding: Spacing.three + 2, borderRadius: Radius.card, backgroundColor: C.card, ...Elevation.resting },
  head: { alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1, gap: 1 },
  status: { fontSize: 18, lineHeight: 23, color: C.text },
  line: { fontSize: 13, lineHeight: 18, color: C.textMuted },
}));
