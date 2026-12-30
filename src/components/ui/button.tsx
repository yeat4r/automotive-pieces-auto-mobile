import { Feather, FontAwesome } from '@expo/vector-icons';
import { ActivityIndicator, StyleSheet, View, type ViewStyle } from 'react-native';

import { Brand, familyFor, Radius, Spacing, Tap, Type, type ThemeColor } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useMaybeI18n } from '@/i18n/provider';
import { PressScale } from './press-scale';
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
 * None of them has a disabled-looking-but-tappable state: a disabled button
 * in this app is genuinely not pressable and says why somewhere near itself.
 *
 * `loading` keeps the label and adds a spinner beside it rather than swapping
 * the label out. "Confirmer la commande" turning into a bare spinner leaves
 * the customer unsure what is being waited on; the words staying put, dimmed
 * a little, says "this is happening". It is also not pressable while loading,
 * which is what stops a second tap from placing a second order.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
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
  loading?: boolean;
  /** A leading Feather glyph, for the few buttons whose verb is clearer with one. */
  icon?: React.ComponentProps<typeof Feather>['name'];
  /** WhatsApp's own mark, in its green, on a quiet button: beside the page's gold one, where two loud colours would shout. */
  mark?: 'whatsapp';
  style?: ViewStyle;
  testID?: string;
}) {
  const { C } = useTheme();
  const fill = useFill();
  const pressedFill = usePressed();
  const rtl = useMaybeI18n()?.rtl ?? false;
  const ink = C[LABEL[variant]];
  const ripple = variant === 'secondary' ? C.ripple : variant === 'primary' ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.2)';

  return (
    <PressScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      // Android's own answer to a touch, spreading from the finger, inside the button's corners.
      android_ripple={{ color: ripple, foreground: true }}
      style={[styles.base, fill[variant], disabled && styles.disabled, style]}
      // Pressed, it gives a little and darkens, rather than fades: fading the
      // whole button takes the label down with it, and the press reads as the
      // button going away.
      pressedStyle={pressedFill[variant]}
      scaleTo={0.975}
    >
      <View style={[styles.inner, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        {loading ? (
          <ActivityIndicator size="small" color={ink} />
        ) : variant === 'whatsapp' ? (
          <FontAwesome name="whatsapp" size={22} color={ink} />
        ) : mark ? (
          <FontAwesome name={mark} size={21} color={C.success} />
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
            opacity: loading ? 0.75 : 1,
            flexShrink: 1,
          }}
        >
          {label}
        </Text>
      </View>
    </PressScale>
  );
}

const useFill = themed(({ C }) => ({
  primary: { backgroundColor: C.accent },
  secondary: { backgroundColor: C.button },
  danger: { backgroundColor: C.dangerFill },
  whatsapp: { backgroundColor: Brand.green700 },
}));

const usePressed = themed(({ C }) => ({
  primary: { backgroundColor: C.accentPressed },
  secondary: { backgroundColor: C.buttonPressed },
  danger: { backgroundColor: C.dangerPressed },
  whatsapp: { backgroundColor: Brand.green800 },
}));

const LABEL: Record<Variant, ThemeColor> = {
  primary: 'onAccent',
  secondary: 'text',
  danger: 'textInverse',
  whatsapp: 'textInverse',
};

const styles = StyleSheet.create({
  base: {
    minHeight: Tap.primary,
    borderRadius: Radius.card,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  inner: {
    paddingVertical: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  disabled: {
    opacity: 0.4,
  },
});
