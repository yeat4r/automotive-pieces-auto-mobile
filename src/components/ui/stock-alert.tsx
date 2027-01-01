import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { productApi } from '@/api/product';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import { mayNotify, pushAvailable, pushToken } from '@/services/notifications';
import { useNotify } from '@/store/notify';
import { Bell } from './bell';
import { Button } from './button';
import { Fold } from './fold';
import { Text } from './text';

/**
 * "Me prévenir quand elle est en stock" — for a part that is not on the
 * shelf. One push, the first time the shop's stock for it goes above zero
 * (the website's notifyBackInStock). Only where push can really work.
 */
export function StockAlert({ slug }: { slug: string }) {
  const { C } = useTheme();
  const { t, locale, rtl } = useI18n();
  const on = useNotify((s) => s.stock.includes(slug));
  const setStock = useNotify((s) => s.setStock);
  const [busy, setBusy] = useState(false);
  const [news, setNews] = useState(false);
  const [problem, setProblem] = useState<'denied' | 'failed' | null>(null);
  if (!pushAvailable) return null;

  const turnOn = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const push = await pushToken({ ask: true });
      if (!push) return setProblem((await mayNotify({ ask: false })) ? 'failed' : 'denied');
      await productApi.alertWhenBack(slug, push, locale);
      feel.done();
      setNews(true);
      setStock(slug, true);
    } catch {
      setProblem('failed');
    } finally {
      setBusy(false);
    }
  };
  const turnOff = async () => {
    setBusy(true);
    try {
      const push = await pushToken({ ask: false });
      if (push) await productApi.stopAlert(slug, push);
      setStock(slug, false);
    } catch {
      setProblem('failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Fold open={on} gap={Spacing.two}>
        <View style={[styles.on, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Bell on={on} news={news} />
          <Text variant="hint" tone={C.success} style={[styles.flex, { textAlign: rtl ? 'right' : 'left' }]} accessibilityLiveRegion="polite">
            {t('notify.stock.active')}
          </Text>
        </View>
      </Fold>
      <Button
        label={on ? t('notify.stock.off') : t('notify.stock.ask')}
        variant="secondary"
        icon={on ? undefined : 'bell'}
        loading={busy}
        onPress={() => void (on ? turnOff() : turnOn())}
      />
      <Fold open={Boolean(problem)} gap={Spacing.two}>
        <Text variant="hint" tone={C.danger} accessibilityLiveRegion="polite">
          {problem ? t(problem === 'denied' ? 'notify.denied' : 'notify.failed') : null}
        </Text>
      </Fold>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  on: { alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
});
