import { Feather } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { Border, familyFor, IconSize, Radius, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { feel } from '@/lib/haptics';
import { useI18n } from '@/i18n/provider';
import { Figure } from './figure';

/**
 * − 1 +
 *
 * Every button is a full 44pt target even though the control looks compact:
 * visual compactness is not the same thing as a small touch target, and a
 * quantity stepper is operated with a thumb on a phone held in one hand.
 *
 * At the floor the minus becomes a bin when `onRemove` is given — in the
 * basket, one fewer than one is "take it out", and a minus that silently did
 * nothing at 1 is a control that looks broken. On the product page there is
 * nothing to remove yet, so it simply stops.
 */
export function QuantityStepper({
  value,
  onChange,
  onRemove,
  min = 1,
  max = 99,
  size = 'normal',
}: {
  value: number;
  onChange: (value: number) => void;
  onRemove?: () => void;
  min?: number;
  max?: number;
  size?: 'normal' | 'compact';
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const atFloor = value <= min;
  const removes = atFloor && !!onRemove;
  const compact = size === 'compact';

  return (
    <View
      style={[
        styles.wrap,
        compact && styles.wrapCompact,
        { flexDirection: rtl ? 'row-reverse' : 'row', alignSelf: rtl ? 'flex-end' : 'flex-start' },
      ]}
      accessibilityRole="adjustable"
      accessibilityLabel={t('product.qty')}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment' && value < max) onChange(value + 1);
        if (e.nativeEvent.actionName === 'decrement') {
          if (value > min) onChange(value - 1);
          else onRemove?.();
        }
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={removes ? t('common.remove') : t('product.less')}
        accessibilityState={{ disabled: atFloor && !removes }}
        disabled={atFloor && !removes}
        hitSlop={4}
        onPress={() => {
          feel.tick();
          if (removes) onRemove?.();
          else onChange(value - 1);
        }}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Feather
          name={removes ? 'trash-2' : 'minus'}
          size={IconSize.medium}
          color={atFloor && !removes ? C.textFaint : removes ? C.danger : C.text}
        />
      </Pressable>

      {/* The screen reader already hears the value from the adjustable
          container; reading the digit again is noise. */}
      <View style={styles.value} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Figure text={String(value)} align="center" style={{ fontFamily: familyFor('headingStrong', rtl), fontSize: 17, lineHeight: 22, color: C.text }} />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('product.more')}
        accessibilityState={{ disabled: value >= max }}
        disabled={value >= max}
        hitSlop={4}
        onPress={() => {
          feel.tick();
          onChange(value + 1);
        }}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Feather name="plus" size={IconSize.medium} color={value >= max ? C.textFaint : C.text} />
      </Pressable>
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  wrap: {
    alignItems: 'center',
    borderRadius: Radius.pill,
    borderWidth: Border.thin,
    borderColor: C.border,
    backgroundColor: C.card,
    minHeight: Tap.primary,
  },
  value: { minWidth: 28, alignItems: 'center' },
  wrapCompact: {
    minHeight: Tap.min,
  },
  button: {
    width: Tap.min,
    height: Tap.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
  pressed: {
    backgroundColor: C.surfacePressed,
  },
}));
