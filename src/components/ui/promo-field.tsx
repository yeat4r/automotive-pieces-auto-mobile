import { Feather } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';

import type { PromoProblem } from '@/api/orders';
import { Border, IconSize, Radius, Spacing, Tap } from '@/constants/theme';
import { quoteOf, type QuoteState } from '@/hooks/use-cart-quote';
import { useShake } from '@/hooks/use-shake';
import { themed, useTheme } from '@/hooks/use-theme';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { formatDT } from '@/lib/format';
import { feel } from '@/lib/haptics';
import { Move } from '@/lib/motion';
import { track } from '@/services/analytics';
import { useCart } from '@/store/cart';
import { Button } from './button';
import { Fold, Plus } from './fold';
import { Spark } from './spark';
import { Text } from './text';
import { Tick } from './tick';

/** What the shop has said of a code: no reason, it applies. */
type Said = { code: string; reason?: PromoProblem; minSubtotal?: number };
/** Said of a code that is taken out in the same breath (hooks/use-cart-quote): it is not held, it is refused. */
const GONE: PromoProblem[] = ['unknown', 'too_many'];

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
 * It opens under its own row and stays open while the shop is asked. Yes: the
 * row turns green, the tick is written on it, and it says what the code takes
 * off. No: the field shakes its head and keeps what was typed, which was most
 * often one letter away from right.
 *
 * It is a row of the payment's card (ui/group).
 */
export function PromoField({ state }: { state: QuoteState }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const quote = quoteOf(state);
  const code = useCart((s) => s.promoCode);
  const dropped = useCart((s) => s.promoDropped);
  const setCode = useCart((s) => s.setPromoCode);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };

  // What was said of this very code stands while the basket is priced again,
  // for another way of delivering it: the same code is not judged twice in
  // front of the customer.
  const [last, setLast] = useState<Said | null>(null);
  const said: Said | null = !code
    ? null
    : quote?.promo?.code === code
      ? { code }
      : state.status === 'loaded' && quote?.promoError && !GONE.includes(quote.promoError.reason)
        ? { code, reason: quote.promoError.reason, minSubtotal: quote.promoError.minSubtotal }
        : last?.code === code
          ? last
          : null;
  if (said && (last?.code !== said.code || last.reason !== said.reason || last.minSubtotal !== said.minSubtotal)) setLast(said);

  // Open from the press until the answer: an answer that comes while it is open was asked for here.
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [yes, setYes] = useState(0);
  const [no, setNo] = useState(0);
  const [refused, setRefused] = useState(dropped);
  if (said && open) {
    setOpen(false);
    if (said.reason) setNo(no + 1);
    else setYes(yes + 1);
  }
  if (dropped !== refused) {
    setRefused(dropped);
    if (dropped) setNo(no + 1);
  }
  const form = !said && (open || Boolean(dropped));
  const waiting = open && Boolean(code) && !said && state.status === 'loading';

  const field = useRef<TextInputInstance>(null);
  const applied = said && !said.reason ? said.code : null;
  const off = applied && quote ? quote.discount : 0;
  useEffect(() => {
    if (!yes) return;
    feel.done();
    field.current?.blur();
  }, [yes]);
  useEffect(() => {
    if (no) feel.no();
  }, [no]);
  const head = useShake(no);

  const ask = () => {
    setText('');
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    setCode(null);
  };
  const type = (next: string) => {
    // While the shop is being asked, the field stays as it was sent, and the keyboard where it is.
    if (waiting) return;
    setText(next);
    if (!dropped) return;
    setOpen(true);
    setCode(null);
  };
  const apply = () => {
    if (!text.trim() || waiting) return;
    track('promo_entered', {});
    setOpen(true);
    setCode(text);
  };

  const line = !said
    ? t('cart.promo.checking', { code: code ?? '' })
    : said.reason
      ? t(`cart.promo.err.${said.reason}` as DictKey, { code: said.code, amount: said.minSubtotal != null ? formatDT(said.minSubtotal) : '' })
      : t('cart.promo.applied', { code: said.code });
  useEffect(() => {
    if (yes) AccessibilityInfo.announceForAccessibility(`${t('cart.promo.applied', { code: applied ?? '' })}, −${formatDT(off)}`);
    // Once, as it is accepted: the figure it is said with is the one that came with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yes]);

  // Held: applied, not applying and why, or kept from before and not judged yet.
  const held = Boolean(code) && !open;
  return (
    <View>
      <View style={styles.line}>
        <LayoutAnimationConfig skipEntering>
          {said ? <Animated.View key={said.reason ? 'caution' : 'ok'} entering={Move.comes} exiting={Move.goes} pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: said.reason ? C.cautionSurface : C.successSurface }]} /> : null}
          {held ? (
            <Animated.View key={said ? (said.reason ?? 'ok') : 'checking'} entering={Move.comes} exiting={Move.goes} style={[styles.held, row]}>
              {applied ? (
                <View style={styles.seal}>
                  <Tick size={SEAL} after={60} there={!yes} style={styles.tick} />
                  <View style={styles.sealMiddle}>
                    <Spark times={yes} color={C.success} />
                  </View>
                </View>
              ) : (
                <Feather name={said ? 'alert-circle' : 'tag'} size={IconSize.large} color={said ? C.cautionText : C.textMuted} />
              )}
              <Text variant="body" tone={applied ? C.success : C.text} style={[styles.flex, align]} accessibilityLiveRegion="polite">
                {line}
              </Text>
              {off > 0 ? (
                <Text variant="body" tone={C.success} numberOfLines={1}>
                  {`−${formatDT(off)}`}
                </Text>
              ) : null}
              <Pressable accessibilityRole="button" accessibilityLabel={t('cart.promo.remove')} onPress={() => setCode(null)} style={styles.x}>
                <Feather name="x" size={IconSize.large} color={C.textMuted} />
              </Pressable>
            </Animated.View>
          ) : (
            <Animated.View key="ask" entering={Move.comes} exiting={Move.goes}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: form }}
                aria-expanded={form}
                disabled={waiting}
                onPress={form ? close : ask}
                style={({ pressed }) => [styles.ask, row, pressed && styles.pressed]}
              >
                <Feather name="tag" size={IconSize.large} color={C.text} />
                <Text variant="body" tone={C.text} style={[styles.flex, align]}>
                  {t('cart.promo.ask')}
                </Text>
                <Plus open={form} />
              </Pressable>
            </Animated.View>
          )}
        </LayoutAnimationConfig>
      </View>
      <Fold open={form}>
        <View style={styles.form}>
          <Animated.View style={[row, styles.entry, head]}>
            <TextInput
              ref={field}
              value={text}
              onChangeText={type}
              onSubmitEditing={apply}
              submitBehavior="submit"
              autoFocus={open}
              selectTextOnFocus
              autoCapitalize="characters"
              autoCorrect={false}
              autoComplete="off"
              maxLength={40}
              returnKeyType="done"
              placeholder="ETE10"
              placeholderTextColor={C.textFaint}
              accessibilityLabel={t('cart.promo.label')}
              style={[styles.input, dropped ? styles.inputWrong : null, { writingDirection: 'ltr', textAlign: rtl ? 'right' : 'left' }]}
            />
            <Button label={t('cart.promo.apply')} variant="secondary" onPress={apply} disabled={!text.trim()} loading={waiting} />
          </Animated.View>
          <Fold open={Boolean(dropped)} gap={Spacing.two}>
            <Text variant="hint" tone={C.danger} style={align} accessibilityLiveRegion="polite">
              {dropped ? t(`cart.promo.err.${dropped.reason}` as DictKey, { code: dropped.code, amount: '' }) : null}
            </Text>
          </Fold>
        </View>
      </Fold>
    </View>
  );
}

/** The disc its tick is written on: the glyph it takes the place of, and the room it has round it. */
const SEAL = IconSize.large + 2;

const useStyles = themed(({ C }) => ({
  flex: { flex: 1, minWidth: 0 },
  line: { minHeight: Tap.primary + 12 },
  ask: { alignItems: 'center', gap: Spacing.three, minHeight: Tap.primary + 12, paddingHorizontal: Spacing.three },
  pressed: { backgroundColor: C.surface },
  form: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.three },
  entry: { gap: Spacing.two, alignItems: 'center' },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: Tap.primary,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.tile,
    borderWidth: Border.thin,
    borderColor: C.border,
    color: C.text,
    fontSize: 16,
    letterSpacing: 1,
  },
  inputWrong: { borderColor: C.danger },
  held: { alignItems: 'center', gap: Spacing.three, minHeight: Tap.primary + 12, paddingVertical: Spacing.two, paddingHorizontal: Spacing.three },
  seal: { width: SEAL, height: SEAL, marginHorizontal: (IconSize.large - SEAL) / 2 },
  sealMiddle: { position: 'absolute', left: SEAL / 2, top: SEAL / 2 },
  tick: { left: 0, top: 0, borderWidth: 0 },
  x: { width: Tap.min, height: Tap.min, alignItems: 'center', justifyContent: 'center', marginHorizontal: -(Tap.min - IconSize.large) / 2 },
}));
