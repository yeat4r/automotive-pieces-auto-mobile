import { Feather } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { ApiError } from '@/api/client';
import { ordersApi } from '@/api/orders';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { ParcelArt } from '@/illustrations/milestone';
import { phoneAsTyped } from '@/lib/checkout';
import { feel } from '@/lib/haptics';
import { useOrders } from '@/store/orders';

/** What every order's number begins with; the customer types the rest. */
const PREFIX = 'CMD-';

/**
 * Retrouver une commande — the reference, the phone number, and the order is
 * back on this phone.
 *
 * For an order placed on the website, on another phone, or on this one
 * before the app was reinstalled. The shop checks the pair with the same rule
 * as the website's own form and, on a match, issues this phone its own key.
 *
 * One message for every failure, the website's, because the shop gives one
 * answer for every failure: telling a guesser "that reference exists but the
 * number is wrong" would tell them which references are real.
 */
export default function FindOrderScreen() {
  const { C } = useTheme();
  const styles = useStyles();
  const params = useLocalSearchParams<{ ref?: string }>();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const remember = useOrders((s) => s.remember);
  const [number, setNumber] = useState((params.ref ?? '').replace(/\D/g, ''));
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<DictKey | null>(null);

  const find = async () => {
    setError(null);
    setBusy(true);
    try {
      const found = await ordersApi.lookup(PREFIX + number, phone.trim());
      const order = await ordersApi.get(found.ref, found.token);
      await remember(
        { ref: order.ref, placedAt: order.createdAt, total: order.total, itemCount: order.items.reduce((n, i) => n + i.qty, 0), lead: { name: order.items[0]?.name ?? '', families: order.items.slice(0, 3).map((i) => i.familySlug) } },
        found.token,
      );
      router.replace({ pathname: '/suivi/[ref]', params: { ref: order.ref } });
    } catch (err) {
      const kind = err instanceof ApiError ? err.failure.kind : 'offline';
      setError(
        kind === 'notFound'
          ? 'account.findFail'
          : kind === 'rateLimited'
            ? 'account.findRateLimited'
            : kind === 'offline' || kind === 'timeout'
              ? 'state.offlineBody'
              : 'state.serverBody',
      );
      feel.no();
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: t('account.find') }} />
      <ScrollView keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <View style={styles.scene}>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <ParcelArt width={118} />
              <View style={styles.lens}>
                <Feather name="search" size={20} color={C.onInk} />
              </View>
            </View>
            <Text variant="body" tone={C.textMuted} style={styles.why}>
              {t('account.findWhy')}
            </Text>
          </View>
          <FormField
            label={t('account.findRef')}
            prefix={PREFIX}
            placeholder="1042"
            value={number}
            onChangeText={(v) => setNumber(v.replace(/\D/g, ''))}
            keyboardType="number-pad"
            maxLength={16}
            ltr
            testID="find-ref"
          />
          <FormField
            label={t('account.findPhone')}
            prefix="+216"
            placeholder="22 334 455"
            value={phone}
            onChangeText={(v) => setPhone(phoneAsTyped(v, phone))}
            keyboardType="phone-pad"
            autoComplete="tel"
            maxLength={30}
            ltr
            onSubmitEditing={find}
            testID="find-phone"
          />
          {error ? (
            <Text variant="hint" tone={C.danger} accessibilityLiveRegion="assertive" style={{ textAlign: rtl ? 'right' : 'left' }}>
              {t(error)}
            </Text>
          ) : null}
          <Button label={t('account.findSubmit')} onPress={find} loading={busy} disabled={number.length < 1 || phone.replace(/\D/g, '').length < 8} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = themed(({ C }) => ({
  root: { flex: 1, backgroundColor: C.background },
  scroll: { paddingBottom: Spacing.six },
  column: { width: '100%', maxWidth: 520, alignSelf: 'center', padding: Spacing.three, gap: Spacing.three },
  scene: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.three },
  lens: { position: 'absolute', right: -10, bottom: 2, width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: C.background, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  why: { textAlign: 'center', maxWidth: 300 },
}));
