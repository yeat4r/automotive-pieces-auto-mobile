import { Feather } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError } from '@/api/client';
import { justPlaced, ordersApi, type Order } from '@/api/orders';
import { Button } from '@/components/ui/button';
import { Popper } from '@/components/ui/confetti';
import { OrderNotify } from '@/components/ui/order-notify';
import { Loading } from '@/components/ui/states';
import { BAR_CORNER, StickyBar } from '@/components/ui/sticky-bar';
import { Text } from '@/components/ui/text';
import { Ticket, TicketField } from '@/components/ui/ticket';
import { Brand, familyFor, Radius, Spacing, Tap } from '@/constants/theme';
import { useResource } from '@/hooks/use-resource';
import { useShopSettings } from '@/hooks/use-shop-settings';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { estimateDays, estimateHours } from '@/lib/estimate-text';
import { formatDate, formatDT, ltr } from '@/lib/format';
import { feel } from '@/lib/haptics';
import { coveredFor } from '@/store/order-moment';
import { useOrders } from '@/store/orders';

/**
 * Commande, step 4 of 4: it went through, and here is the ticket.
 *
 * The one screen in the app allowed a flourish: the shop prints the order's
 * ticket (components/ui/ticket), and the popper on its stub goes off when it
 * is out. After the picture the owner sent (December 25, 2026): thanks on the
 * stub, the facts under the tear, the thing that matters most in a tile of
 * its own — there it was a card, here it is the day the parts arrive — and a
 * barcode at the foot, which is the order's own number for a scanner.
 *
 * Everything on it is the order's: its number, what is to pay, when it was
 * placed, the date the shop stored with it (lib/delivery-estimate), the
 * courier's hours and the place. Without a date the tile says how it comes.
 *
 * "Enregistrée", not "confirmée". The order is PENDING until the shop
 * confirms it, usually by phone; calling it confirmed here would be the app
 * promising something on the shop's behalf. What happens next is said under
 * the ticket, in three lines the customer can hold the shop to.
 */
export default function ConfirmationScreen() {
  const { ref } = useLocalSearchParams<{ ref: string }>();
  const tokenFor = useOrders((s) => s.tokenFor);

  const load = useCallback(
    async (signal: AbortSignal): Promise<Order> => {
      const cached = justPlaced.get(ref);
      if (cached) return cached;
      const token = await tokenFor(ref);
      if (!token) throw new ApiError({ kind: 'unauthorized' }, 'no token on this phone');
      return ordersApi.get(ref, token, signal);
    },
    [ref, tokenFor],
  );
  const order = useResource(load);

  return (
    <>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      {order.status === 'loaded' ? <Body order={order.data} /> : order.status === 'loading' ? <Loading /> : <Body order={null} refNumber={ref} />}
    </>
  );
}

function Body({ order, refNumber }: { order: Order | null; refNumber?: string }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, locale, rtl } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const settings = useShopSettings();
  const still = useReducedMotion();
  // The order's tick is still over the page when it comes straight from the checkout.
  const [after] = useState(coveredFor);
  const [printed, setPrinted] = useState(still);
  const out = useCallback(() => {
    feel.done();
    setPrinted(true);
  }, []);
  const ref = order?.ref ?? refNumber ?? '';
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const start = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const side = rtl ? 'right' : 'left';
  const first = order?.customerName.trim().split(/\s+/)[0] ?? '';
  const delivery = order?.deliveryMethod !== 'PICKUP';
  const estimate = order?.estimate ?? null;
  const hours = estimate ? estimateHours(estimate, locale) : null;
  const place = order && delivery ? [order.address?.split(',')[0]?.trim(), order.governorate].filter(Boolean).join(', ') : '';
  const days = estimate && delivery ? estimateDays(estimate, locale) : null;
  // Texts at each step only where the shop can send them (lib/sms on the website).
  const texts = settings.status === 'loaded' && settings.data.auth?.phoneCode === true;
  const steps: { icon: React.ComponentProps<typeof Feather>['name']; title: string; sub?: string }[] = order
    ? [
        { icon: 'check-circle', title: t('done.step.confirm'), sub: texts ? t('done.step.sms') : undefined },
        delivery ? { icon: 'truck', title: t('done.step.ship') } : { icon: 'home', title: t('done.step.pickup') },
        { icon: 'credit-card', title: t(delivery ? 'done.step.pay' : 'done.step.payPickup', { total: formatDT(order.total) }) },
      ]
    : [];

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.column}>
          <Ticket
            code={ref}
            after={after}
            onOut={out}
            stub={
              <>
                <Popper on={printed} />
                <Text variant="screenTitle" style={styles.centred} accessibilityRole="header">
                  {first ? t('done.thanksName', { name: first }) : t('done.thanksNoName')}
                </Text>
                <Text variant="body" tone={C.textMuted} style={styles.centred}>
                  {t('done.saved')}
                </Text>
              </>
            }
          >
            <View style={[row, styles.fields]}>
              <TicketField wide label={t('done.ref')} value={ltr(ref)} align={side} testID="done-ref" />
              {order ? <TicketField label={t('track.amount')} value={formatDT(order.total)} align={side} /> : null}
            </View>
            {order ? (
              <View style={[row, styles.fields]}>
                <TicketField wide label={t('done.when')} value={formatDate(order.createdAt, locale)} align={side} />
                <TicketField label={t('done.payment')} value={t(delivery ? 'done.cod' : 'done.codPickup')} align={side} />
              </View>
            ) : null}
            {/* What the customer wants to know first, in a tile of its own: the day, the courier's hours, the place. */}
            {order ? (
              <View style={[row, styles.arrival]} testID="done-eta">
                <View style={styles.arrivalIcon}>
                  <Feather name={delivery ? 'truck' : 'home'} size={19} color={C.onAccent} />
                </View>
                <View style={styles.flex}>
                  {days ? (
                    <Text variant="hint" style={start}>
                      {t('eta.label')}
                    </Text>
                  ) : null}
                  <Text style={[styles.arrivalDay, start, { fontFamily: familyFor('bodySemi', rtl) }]}>{days ? days.charAt(0).toUpperCase() + days.slice(1) : t(delivery ? 'checkout.home' : 'checkout.pickup')}</Text>
                  {hours || place ? (
                    <Text variant="hint" style={start}>
                      {[hours ? ltr(hours) : null, place].filter(Boolean).join(' · ')}
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : null}
          </Ticket>

          {/* What happens now, in three lines the customer can hold the shop to. */}
          {steps.length ? (
            <View style={styles.next}>
              <Text style={[styles.nextTitle, start, { fontFamily: familyFor('heading', rtl) }]}>{t('done.next')}</Text>
              {steps.map((step, i) => (
                <View key={step.title} style={[row, styles.step]}>
                  <View style={styles.stepRail}>
                    <View style={styles.stepIcon}>
                      <Feather name={step.icon} size={18} color={C.text} />
                    </View>
                    {i < steps.length - 1 ? <View style={styles.stepLine} /> : null}
                  </View>
                  <View style={[styles.flex, styles.stepText, i === steps.length - 1 && styles.stepLast]}>
                    <Text style={[styles.stepTitle, start, { fontFamily: familyFor('bodyMedium', rtl) }]}>{step.title}</Text>
                    {step.sub ? (
                      <Text variant="hint" style={start}>
                        {step.sub}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {ref ? <OrderNotify orderRef={ref} auto /> : null}
        </View>
      </ScrollView>

      <StickyBar>
        <Button label={t('done.track')} onPress={() => router.replace({ pathname: '/suivi/[ref]', params: { ref } })} />
        <Pressable accessibilityRole="button" onPress={() => router.dismissTo('/')} style={({ pressed }) => [styles.shopOn, pressed && styles.shopOnPressed]}>
          <Text style={[styles.shopOnText, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('done.continue')}</Text>
        </Pressable>
      </StickyBar>
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
  scroll: { paddingTop: Spacing.three, paddingBottom: BAR_CORNER + Spacing.four },
  column: { width: '100%', maxWidth: 460, alignSelf: 'center', paddingHorizontal: Spacing.four, gap: Spacing.three },
  flex: { flex: 1, minWidth: 0, gap: 1 },
  centred: { textAlign: 'center' },
  fields: { gap: Spacing.three },
  arrival: { alignItems: 'center', gap: Spacing.three - 2, padding: 14, borderRadius: Radius.tile, backgroundColor: C.surface },
  arrivalIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.gold500 },
  arrivalDay: { fontSize: 16, lineHeight: 22, color: C.text },
  next: { padding: 20, borderRadius: Radius.card, backgroundColor: C.card, ...Elevation.resting },
  nextTitle: { fontSize: 17, lineHeight: 23, color: C.text, marginBottom: Spacing.three },
  step: { gap: Spacing.three, alignItems: 'stretch' },
  stepRail: { width: 36, alignItems: 'center' },
  stepIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  stepLine: { flex: 1, width: 2, minHeight: 12, backgroundColor: C.border },
  stepText: { paddingTop: 7, paddingBottom: Spacing.three, gap: 2 },
  stepLast: { paddingBottom: 0 },
  stepTitle: { fontSize: 15, lineHeight: 21, color: C.text },
  shopOn: { minHeight: Tap.min, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill },
  shopOnPressed: { backgroundColor: C.surface },
  shopOnText: { fontSize: 15, lineHeight: 20, color: C.text },
}));
