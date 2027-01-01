import { useState } from 'react';
import { View } from 'react-native';

import { ordersApi, type Order } from '@/api/orders';
import { Radius, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import { track } from '@/services/analytics';
import { useOrders } from '@/store/orders';
import { Button } from './button';
import { Fold } from './fold';
import { FormField } from './form-field';
import { Stars } from './stars';
import { Swap } from './swap';
import { Text } from './text';

/**
 * "Comment s'est passée cette commande ?" — once the shop has marked it
 * delivered, and only then. Stars and an optional sentence, for the shop:
 * nothing here is published, and the card says so.
 */
export function OrderRating({ order, onRated }: { order: Order; onRated: (order: Order) => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const tokenFor = useOrders((s) => s.tokenFor);
  // What the shop has just answered, until the order is read again.
  const [answered, setAnswered] = useState<Order['review']>(null);
  const given = answered ?? order.review ?? null;
  const [editing, setEditing] = useState(!given);
  const [stars, setStars] = useState(given?.stars ?? 0);
  const [comment, setComment] = useState(given?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [thanks, setThanks] = useState(0);
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };

  if (order.status !== 'DELIVERED') return null;

  const send = async () => {
    if (!stars) return;
    setBusy(true);
    setFailed(false);
    try {
      const key = await tokenFor(order.ref);
      if (!key) throw new Error('no key');
      const updated = await ordersApi.review(order.ref, key, { stars, comment: comment.trim() || undefined });
      track('order_rated', { stars, comment: Boolean(comment.trim()) });
      feel.done();
      setAnswered(updated.review);
      setEditing(false);
      setThanks((n) => n + 1);
      onRated(updated);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  // One card, and its parts give way to each other: what was asked folds up as the thanks come.
  return (
    <View style={styles.card}>
      <Swap of={editing} glides>
        <Text variant="rowTitle" style={styles.centred} accessibilityLiveRegion="polite">
          {editing ? t('rating.title') : t('rating.thanks')}
        </Text>
      </Swap>
      <Stars value={stars} onChange={setStars} disabled={!editing} thanks={thanks} />
      <Fold open={editing} gap={Spacing.two}>
        <Text variant="hint" style={styles.centred}>
          {t('rating.why')}
        </Text>
      </Fold>
      {/* Two taps when the stars say it all; the words once there is a mark to explain. */}
      <Fold open={editing && stars > 0} gap={Spacing.two}>
        <View style={styles.words}>
          <FormField label={t('rating.comment')} value={comment} onChangeText={setComment} multiline maxLength={1000} />
          <Fold open={failed} gap={Spacing.two}>
            <Text variant="hint" tone={C.danger} accessibilityLiveRegion="polite">
              {t('rating.failed')}
            </Text>
          </Fold>
          <Button label={t('rating.send')} onPress={() => void send()} disabled={!stars} loading={busy} />
        </View>
      </Fold>
      <Fold open={!editing} gap={Spacing.two}>
        <View style={styles.words}>
          {given?.comment ? (
            <Text variant="body" style={align}>
              {`« ${given.comment} »`}
            </Text>
          ) : null}
          <Button label={t('rating.edit')} variant="secondary" onPress={() => setEditing(true)} />
        </View>
      </Fold>
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.card, backgroundColor: C.card, ...Elevation.resting },
  centred: { textAlign: 'center' },
  words: { gap: Spacing.two },
}));
