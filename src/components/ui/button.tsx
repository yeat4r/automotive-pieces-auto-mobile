import { Feather, FontAwesome } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { familyFor, Spacing, Tap, Type, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLasting } from '@/hooks/use-waited';
import { useMaybeI18n } from '@/i18n/provider';
import { Ease, timed } from '@/lib/motion';
import { Dots } from './dots';
import { Key, type KeyTone } from './key';
import { Text } from './text';

type Variant = 'primary' | 'secondary' | 'danger' | 'whatsapp';

/**
 * The shop has three buttons and one of them is gold.
 *
 * `primary` is a gold fill with black text on it. That is the only place gold
 * is allowed: `gold-500` on white measures 2.09:1 and fails WCAG AA for text,
 * which the website found out the hard way, so there is no gold-text variant
 * here to reach for by mistake.
 *
 * `secondary` is a quiet grey with the page's own ink: the other thing one
 * could do, without a line round it.
 *
 * `danger` is a red fill with white text, copied from the website's own
 * destructive buttons (`bg-red-600 … text-white`). It exists because the
 * garage's "retirer ce véhicule" confirmation was shipping with a gold
 * button on it, which is the shop's yes-do-this colour: the two buttons in
 * that dialog looked like a choice between cancelling and proceeding rather
 * than between keeping and deleting. Gold means go; it must not also mean
 * destroy.
 *
 * `whatsapp` is WhatsApp's own: green, with its logo. A customer finds
 * WhatsApp by that mark and that colour before reading a word. The green is
 * the storefront's green-700 rather than WhatsApp's #25D366: white on #25D366
 * measures 2:1, and the label has to be read.
 *
 * Each is a key (components/ui/key): a face on its own darker side, that goes
 * down under the finger and comes back up.
 *
 * None of them has a disabled-looking-but-tappable state: a disabled button
 * in this app is genuinely not pressable — it is down, and grey, until the
 * page has what it needs — and says why somewhere near itself.
 *
 * `loading` keeps the label and adds the wait beside it rather than swapping
 * the label out. "Confirmer la commande" turning into a bare spinner leaves
 * the customer unsure what is being waited on; the words staying, and gliding
 * aside for the wait, says "this is happening". It is also not pressable while
 * loading, which is what stops a second tap from placing a second order: the
 * key stays down until the shop has answered.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  working = false,
  icon,
  mark,
  style,
  testID,
  accessibilityLabel,
}: {
  label: string;
  /** What a screen reader says, when the visible label is a short form of it. */
  accessibilityLabel?: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  /** Pressed, and the shop is being asked. */
  loading?: boolean;
  /** What it says is being worked out again, and nobody pressed it for that. */
  working?: boolean;
  /** A leading Feather glyph, for the few buttons whose verb is clearer with one. */
  icon?: React.ComponentProps<typeof Feather>['name'];
  /** WhatsApp's own mark, in its green, on a quiet button: beside the page's gold one, where two loud colours would shout. */
  mark?: 'whatsapp';
  style?: ViewStyle;
  testID?: string;
}) {
  const { C } = useTheme();
  const rtl = useMaybeI18n()?.rtl ?? false;
  const busy = loading || working;
  const waits = useLasting(working) || loading;
  const off = disabled && !busy;
  const ink = off ? C.textFaint : C[LABEL[variant]];

  return (
    <Key
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: disabled || busy, busy }}
      tone={TONE[variant]}
      off={off}
      held={loading}
      deaf={working}
      onPress={onPress}
      style={style}
      face={styles.face}
    >
      <View style={[styles.inner, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <Lead waits={waits} ink={ink} rtl={rtl}>
          {variant === 'whatsapp' ? <FontAwesome name="whatsapp" size={22} color={ink} /> : mark ? <FontAwesome name={mark} size={21} color={off ? ink : C.success} /> : icon ? <Feather name={icon} size={18} color={ink} /> : null}
        </Lead>
        <Text
          grow={1.4}
          style={{
            ...Type.rowTitle,
            fontFamily: familyFor('display', rtl),
            color: ink,
            textAlign: 'center',
            flexShrink: 1,
          }}
        >
          {label}
        </Text>
      </View>
    </Key>
  );
}

/**
 * What stands before the words: the button's own mark, and the wait in its
 * place. Where there is no mark, the wait has room made for it and given
 * back, so that the words glide and are never pushed.
 */
function Lead({ waits, ink, rtl, children }: { waits: boolean; ink: string; rtl: boolean; children: React.ReactNode }) {
  // Here as long as there is something of it to be seen.
  const [shown, setShown] = useState(waits);
  if (waits && !shown) setShown(true);
  const on = useSharedValue(waits ? 1 : 0);
  useEffect(() => {
    on.set(
      withTiming(waits ? 1 : 0, timed(waits ? 240 : 180, Ease.inOut), (done) => {
        if (done && !waits) runOnJS(setShown)(false);
      }),
    );
  }, [waits, on]);
  const marked = Boolean(children);
  const room = useAnimatedStyle(() => ({ width: marked ? MARK + Spacing.two : on.get() * (MARK + Spacing.two) }));
  const wait = useAnimatedStyle(() => ({ opacity: on.get() }));
  const mark = useAnimatedStyle(() => ({ opacity: 1 - on.get() }));
  if (!marked && !shown) return null;
  return (
    <Animated.View style={[styles.lead, room]}>
      <View style={[styles.slot, rtl ? { left: Spacing.two } : { right: Spacing.two }]}>
        {marked ? <Animated.View style={mark}>{children}</Animated.View> : null}
        {shown ? (
          <Animated.View style={[StyleSheet.absoluteFill, styles.middle, wait]}>
            <Dots color={ink} />
          </Animated.View>
        ) : null}
      </View>
    </Animated.View>
  );
}

/** As wide as the three dots, and as the marks that stand there. */
const MARK = 22;

const TONE: Record<Variant, KeyTone> = { primary: 'gold', secondary: 'grey', danger: 'red', whatsapp: 'green' };

const LABEL: Record<Variant, ThemeColor> = {
  primary: 'onAccent',
  secondary: 'text',
  danger: 'textInverse',
  whatsapp: 'textInverse',
};

const styles = StyleSheet.create({
  face: { minHeight: Tap.primary, paddingHorizontal: Spacing.four },
  inner: {
    paddingVertical: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lead: { height: MARK, flexShrink: 0 },
  slot: { position: 'absolute', top: 0, width: MARK, height: MARK, alignItems: 'center', justifyContent: 'center' },
  middle: { alignItems: 'center', justifyContent: 'center' },
});
