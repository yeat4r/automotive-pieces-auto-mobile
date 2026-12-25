import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import type { CartQuote } from '@/api/orders';
import { Border, IconSize, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { formatDT } from '@/lib/format';
import { track } from '@/services/analytics';
import { useCart } from '@/store/cart';
import { Button } from './button';
import { Text } from './text';

/**
 * "Vous avez un code promo ?" — folded away until asked for.
 *
 * The phone keeps the code and nothing else. Whether it applies, and for how
 * much, is the shop's answer on the next quote: this component only says
 * what that answer was. A code that does not apply yet (the basket is under
 * its minimum) stays, and starts applying by itself once the basket is big
 * enough; a code the shop does not know is taken out at once (see
 * store/cart dropPromo) and said once.
 *
 * It is a row of the payment's card (ui/group), whichever of its faces shows.
 */
export function PromoField({ quote, stale }: { quote: CartQuote | null; stale: boolean }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const code = useCart((s) => s.promoCode);
  const dropped = useCart((s) => s.promoDropped);
  const setCode = useCart((s) => s.setPromoCode);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };

  const apply = () => {
    if (!text.trim()) return;
    track('promo_entered', {});
    setCode(text);
    setText('');
  };

  // A code is held: applied, waiting on the shop, or not applying (and why).
  if (code) {
    const judged = quote && !stale;
    const applied = judged && quote.promo?.code === code;
    const problem = judged && quote.promoError ? quote.promoError : null;
    const line = applied
      ? t('cart.promo.applied', { code })
      : problem
        ? t(`cart.promo.err.${problem.reason}` as DictKey, { code, amount: problem.minSubtotal != null ? formatDT(problem.minSubtotal) : '' })
        : t('cart.promo.checking', { code });
    return (
      <View style={[styles.held, row, applied ? styles.heldOk : problem ? styles.heldProblem : null]}>
        <Feather name={applied ? 'check-circle' : problem ? 'alert-circle' : 'tag'} size={IconSize.large} color={applied ? C.success : problem ? C.cautionText : C.textMuted} />
        <View style={styles.flex}>
          <Text variant="body" tone={applied ? C.success : C.text} style={align} accessibilityLiveRegion="polite">
            {line}
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('cart.promo.remove')} onPress={() => setCode(null)} style={styles.x}>
          <Feather name="x" size={IconSize.large} color={C.textMuted} />
        </Pressable>
      </View>
    );
  }

  if (!open && !dropped) {
    return (
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={({ pressed }) => [styles.ask, row, pressed && styles.pressed]}>
        <Feather name="tag" size={IconSize.large} color={C.text} />
        <Text variant="body" tone={C.text} style={[styles.flex, align]}>
          {t('cart.promo.ask')}
        </Text>
        <Feather name="plus" size={IconSize.large} color={C.textMuted} />
      </Pressable>
    );
  }

  return (
    <View style={styles.form}>
      <Text variant="hint" tone={C.text} style={align}>
        {t('cart.promo.label')}
      </Text>
      <View style={[row, styles.entry]}>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={apply}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          maxLength={40}
          returnKeyType="done"
          placeholder="ETE10"
          placeholderTextColor={C.textMuted}
          accessibilityLabel={t('cart.promo.label')}
          style={[styles.input, { writingDirection: 'ltr', textAlign: rtl ? 'right' : 'left' }]}
        />
        <Button label={t('cart.promo.apply')} variant="secondary" onPress={apply} disabled={!text.trim()} />
      </View>
      {dropped ? (
        <Text variant="hint" tone={C.danger} style={align} accessibilityLiveRegion="polite">
          {t(`cart.promo.err.${dropped.reason}` as DictKey, { code: dropped.code, amount: '' })}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  flex: { flex: 1, minWidth: 0, gap: 2 },
  ask: { alignItems: 'center', gap: Spacing.three, minHeight: Tap.primary + 12, paddingHorizontal: Spacing.three },
  pressed: { backgroundColor: C.surface },
  form: { gap: Spacing.two, padding: Spacing.three },
  entry: { gap: Spacing.two, alignItems: 'center' },
  input: {
    flex: 1,
    minHeight: Tap.primary,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.tile,
    borderWidth: Border.thin,
    borderColor: C.border,
    color: C.text,
    fontSize: 16,
    letterSpacing: 1,
  },
  held: { alignItems: 'center', gap: Spacing.three, minHeight: Tap.primary + 12, paddingVertical: Spacing.two, paddingHorizontal: Spacing.three },
  heldOk: { backgroundColor: C.successSurface },
  heldProblem: { backgroundColor: C.cautionSurface },
  x: { width: Tap.min, height: Tap.min, alignItems: 'center', justifyContent: 'center', marginHorizontal: -(Tap.min - IconSize.large) / 2 },
}));
