import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ApiError } from '@/api/client';
import { ordersApi, type Order, type ReturnRequest, type ReturnStatus } from '@/api/orders';
import { familyFor, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useShopSettings } from '@/hooks/use-shop-settings';
import { useI18n } from '@/i18n/provider';
import { formatDT, shortDate } from '@/lib/format';
import { canStartReturn, coverCopy, openUntil, RETURN_STEPS, returnStep } from '@/lib/returns';
import { track } from '@/services/analytics';
import { useOrders } from '@/store/orders';
import { useToast } from '@/store/toast';
import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { DetailRow } from './detail-row';
import { Group } from './group';
import { Text } from './text';

const TONE: Record<ReturnStatus, { bg: ThemeColor; fg: ThemeColor }> = {
  REQUESTED: { bg: 'cautionSurface', fg: 'cautionText' },
  APPROVED: { bg: 'surface', fg: 'info' },
  RECEIVED: { bg: 'surface', fg: 'info' },
  RESOLVED: { bg: 'successSurface', fg: 'success' },
  REFUSED: { bg: 'dangerSurface', fg: 'danger' },
  CANCELLED: { bg: 'surface', fg: 'textMuted' },
};

/**
 * "Retours et garantie" on an order.
 *
 * Each request the customer made, with where it stands and everything the
 * shop answered — how to bring the part back, the settlement, the shop's own
 * message — and, while the order is inside a window, the way to start one.
 * The windows and conditions are the shop's answer for this order; this only
 * draws them. Nothing shows before delivery unless a request exists.
 */
export function OrderReturns({ order, onChanged }: { order: Order; onChanged: () => void }) {
  const styles = useStyles();
  const { t, locale, rtl } = useI18n();
  const router = useRouter();
  const requests = order.returns ?? [];
  if (!requests.length && !order.returnOptions) return null;
  const canStart = canStartReturn(order);
  const open = openUntil(order);
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };

  return (
    <View style={styles.root} testID="order-returns">
      <Text accessibilityRole="header" style={[styles.title, align, { fontFamily: familyFor('heading', rtl) }]}>
        {t('returns.title')}
      </Text>
      {requests.map((r) => (
        <RequestCard key={r.ref} request={r} order={order} onChanged={onChanged} />
      ))}
      <Group>
        {[
          ...(order.returnOptions
            ? [
                canStart ? (
                  <DetailRow key="start" icon="rotate-ccw" title={t('returns.start')} sub={open ? t(open.kind === 'return' ? 'guarantee.until' : 'guarantee.warrantyUntil', { date: shortDate(open.date, locale, open.kind === 'warranty') }) : null} onPress={() => router.push({ pathname: '/retour/[ref]', params: { ref: order.ref } })} />
                ) : (
                  <DetailRow key="closed" icon="rotate-ccw" title={t('returns.closedAll')} />
                ),
              ]
            : []),
          <DetailRow key="policy" icon="shield" title={t('returns.policy')} onPress={() => router.push('/garanties')} />,
        ]}
      </Group>
    </View>
  );
}

function RequestCard({ request: r, order, onChanged }: { request: ReturnRequest; order: Order; onChanged: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const settings = useShopSettings();
  const tokenFor = useOrders((s) => s.tokenFor);
  const toast = useToast((s) => s.show);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const step = returnStep(r);
  const tone = TONE[r.status];
  const figures = settings.status === 'loaded' ? settings.data : null;
  const cover = coverCopy(r.cover, r.reason, order.vehicleLabel, figures);
  const address = figures?.pickup?.address ?? null;
  const next = r.status === 'REQUESTED' || r.status === 'APPROVED' || r.status === 'RECEIVED' ? t(`returns.next.${r.status}`) : null;

  const withdraw = async () => {
    setBusy(true);
    try {
      const token = await tokenFor(order.ref);
      if (token) await ordersApi.withdrawReturn(order.ref, token, r.ref);
      track('return_withdrawn', { reason: r.reason });
      toast({ message: t('returns.withdrawn'), tone: 'neutral' });
    } catch (err) {
      const answered = err instanceof ApiError && err.failure.kind === 'server' && err.failure.status === 409;
      toast({ message: t(answered ? 'returns.withdrawTooLate' : 'returns.withdrawFailed'), tone: 'neutral' });
    } finally {
      setBusy(false);
      setConfirm(false);
      onChanged();
    }
  };

  return (
    <View style={styles.request}>
      <View style={[row, styles.requestHead]}>
        <View style={styles.flex}>
          <Text variant="body" tone={C.text} style={[styles.strong, align]}>
            {t('returns.request', { ref: r.ref })}
          </Text>
          <Text variant="hint" style={align}>
            {t(`returns.reason.${r.reason}`)}
          </Text>
        </View>
        <View style={[styles.pill, { backgroundColor: C[tone.bg] }]}>
          <Text variant="hint" tone={C[tone.fg]} style={styles.strong}>
            {t(`returns.status.${r.status}`)}
          </Text>
        </View>
      </View>

      <Text variant="hint" tone={C.text} style={align}>
        {r.items.map((i) => (i.qty > 1 ? `${i.qty} × ${i.name}` : i.name)).join(' · ')}
      </Text>

      {step >= 0 ? (
        <View style={[row, styles.steps]} accessibilityLabel={t(`returns.status.${r.status}`)}>
          {RETURN_STEPS.map((s, i) => (
            <View key={s} style={styles.stepCol}>
              <View style={[styles.stepBar, i <= step && styles.stepBarDone]} />
              <Text style={[styles.stepLabel, i <= step && styles.stepLabelDone, align]} numberOfLines={2}>
                {t(`returns.status.${s}`)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {next ? (
        <Text variant="body" style={align}>
          {next}
        </Text>
      ) : null}

      {r.status === 'APPROVED' && r.method ? (
        <View style={[row, styles.fact]}>
          <Feather name={r.method === 'DROP_OFF' ? 'map-pin' : 'truck'} size={16} color={C.text} />
          <Text variant="body" tone={C.text} style={[styles.flex, align]}>
            {r.method === 'DROP_OFF' && address ? t('returns.dropOffAt', { address }) : t(`returns.method.${r.method}`)}
          </Text>
        </View>
      ) : null}

      {r.status === 'RESOLVED' && r.outcome ? (
        <View style={[row, styles.fact]}>
          <Feather name="check-circle" size={16} color={C.success} />
          <Text variant="body" tone={C.success} style={[styles.flex, styles.strong, align]}>
            {r.outcome === 'REFUNDED' && r.refundAmount !== null ? t('returns.refunded', { amount: formatDT(r.refundAmount) }) : t(`returns.outcome.${r.outcome}`)}
          </Text>
        </View>
      ) : null}

      {r.shopNote ? (
        <View style={styles.note}>
          <Text variant="label" style={align}>
            {t('returns.shopNote')}
          </Text>
          <Text variant="body" tone={C.text} style={align}>
            {`« ${r.shopNote} »`}
          </Text>
        </View>
      ) : null}

      <Text variant="hint" style={align}>
        {t('returns.youWished', { wish: t(`returns.wish.${r.wish}`) })}
        {cover ? ` · ${t(cover.key, cover.vars)}` : ''}
      </Text>

      {r.status === 'REQUESTED' ? <Button label={t('returns.withdraw')} variant="secondary" onPress={() => setConfirm(true)} /> : null}

      <BottomSheet visible={confirm} onClose={() => setConfirm(false)} title={t('returns.withdrawTitle')}>
        <View style={styles.sheet}>
          <Text variant="body">{t('returns.withdrawBody', { ref: r.ref })}</Text>
          <Button label={t('returns.withdrawConfirm')} variant="danger" loading={busy} onPress={() => void withdraw()} />
          <Button label={t('returns.withdrawKeep')} variant="secondary" onPress={() => setConfirm(false)} />
        </View>
      </BottomSheet>
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  root: { gap: Spacing.two },
  title: { fontSize: 18, lineHeight: 24, color: C.text, paddingTop: Spacing.three, paddingBottom: Spacing.one },
  flex: { flex: 1, minWidth: 0 },
  strong: { fontWeight: '600' },
  request: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.card, backgroundColor: C.card, ...Elevation.resting },
  requestHead: { alignItems: 'flex-start', gap: Spacing.two },
  pill: { borderRadius: Radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  steps: { gap: 4, paddingTop: Spacing.one },
  stepCol: { flex: 1, gap: 4 },
  stepBar: { height: 4, borderRadius: 2, backgroundColor: C.border },
  stepBarDone: { backgroundColor: C.success },
  stepLabel: { fontSize: 11, lineHeight: 14, color: C.textFaint },
  stepLabelDone: { color: C.text },
  fact: { alignItems: 'center', gap: Spacing.two },
  note: { gap: 2, padding: Spacing.two, borderRadius: Radius.tile, backgroundColor: C.surface },
  sheet: { gap: Spacing.three, padding: Spacing.three },
}));
