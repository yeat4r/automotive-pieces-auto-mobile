import { Feather, FontAwesome } from '@expo/vector-icons';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { familyFor, Spacing, Tap, Type, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useMaybeI18n } from '@/i18n/provider';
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
 * the customer unsure what is being waited on; the words staying put, dimmed
 * a little, says "this is happening". It is also not pressable while loading,
 * which is what stops a second tap from placing a second order: the key stays
 * down until the shop has answered.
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
  const waits = loading || working;
  const off = disabled && !waits;
  const ink = off ? C.textFaint : C[LABEL[variant]];

  return (
    <Key
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: disabled || waits, busy: waits }}
      tone={TONE[variant]}
      off={off}
      held={loading}
      deaf={working}
      onPress={onPress}
      style={style}
      face={styles.face}
    >
      <View style={[styles.inner, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        {waits ? (
          <Dots color={ink} />
        ) : variant === 'whatsapp' ? (
          <FontAwesome name="whatsapp" size={22} color={ink} />
        ) : mark ? (
          <FontAwesome name={mark} size={21} color={off ? ink : C.success} />
        ) : icon ? (
          <Feather name={icon} size={18} color={ink} />
        ) : null}
        <Text
          grow={1.4}
          style={{
            ...Type.rowTitle,
            fontFamily: familyFor('display', rtl),
            color: ink,
            textAlign: 'center',
            opacity: waits ? 0.75 : 1,
            flexShrink: 1,
          }}
        >
          {label}
        </Text>
      </View>
    </Key>
  );
}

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
    gap: Spacing.two,
  },
});
