import { Feather } from '@expo/vector-icons';
import { forwardRef, useState } from 'react';
import { Platform, Pressable, TextInput, View, type TextInputProps, type TextInputInstance } from 'react-native';

import { Border, familyFor, Radius, Spacing, Tap, Type } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Text } from './text';

/**
 * A labelled input with room for the one thing that is wrong with it.
 *
 * The label sits above the box, always — never a placeholder standing in
 * for a label, which vanishes the moment the customer starts typing and
 * leaves them looking at "22 334 455" with no idea which box it is in.
 *
 * The error replaces the hint rather than stacking under it, and the border
 * goes red with it; the words are what carry the meaning.
 *
 * Focus is the app's own navy border, not the browser's outline — which in
 * the web build drew a gold ring the shop's palette reserves for buttons.
 */
export const FormField = forwardRef<
  TextInputInstance,
  TextInputProps & {
    label: string;
    hint?: string | null;
    error?: string | null;
    /** Right-aligned counter such as "0/17", for fixed-length input. */
    counter?: string | null;
    /** Keep numbers and references left-to-right even in Arabic. */
    ltr?: boolean;
    /** Fixed text before the value, such as "+216" — shown, never typed or sent. */
    prefix?: string;
    /** A password, hidden, with an eye to read it back: what a second field typed blind was for. */
    secret?: boolean;
    /** The only question of its page, whose title asks it just above: bigger, and not asked a second time. */
    large?: boolean;
  }
>(function FormField({ label, hint, error, counter, ltr = false, prefix, secret = false, large = false, style, ...input }, ref) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const direction = ltr ? 'ltr' : rtl ? 'rtl' : 'ltr';
  // Something stands in the box beside what is typed: the box is then the row's, not the input's.
  const boxed = Boolean(prefix) || secret;

  return (
    <View style={styles.field}>
      {large ? null : (
        <View style={[styles.labelRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Text variant="hint" tone={C.text} style={styles.label}>
            {label}
          </Text>
          {counter ? (
            <Text variant="hint" tone={C.textMuted}>
              {counter}
            </Text>
          ) : null}
        </View>
      )}
      <View style={boxed ? [styles.prefixed, large && styles.boxLarge, focused && styles.inputFocused, error ? styles.inputError : null] : undefined}>
      {prefix ? (
        <Text style={[styles.prefix, large && styles.prefixLarge, { fontFamily: familyFor('bodySemi', false) }]} accessibilityElementsHidden importantForAccessibility="no">
          {/* Isolated left-to-right: in Arabic "+216" otherwise reads "216+". */}
          {`\u2066${prefix}\u2069`}
        </Text>
      ) : null}
      <TextInput
        ref={ref}
        placeholderTextColor={C.textFaint}
        accessibilityLabel={label}
        accessibilityHint={error ?? hint ?? undefined}
        secureTextEntry={secret && !shown}
        {...input}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        style={[
          styles.input,
          {
            fontFamily: familyFor('body', rtl && !ltr),
            writingDirection: direction,
            textAlign: direction === 'rtl' ? 'right' : 'left',
          },
          input.multiline && styles.multiline,
          !boxed && focused && styles.inputFocused,
          !boxed && error ? styles.inputError : null,
          prefix ? styles.inputBare : secret ? styles.inputSecret : null,
          large && [styles.inputLarge, { fontFamily: familyFor('bodySemi', rtl && !ltr) }],
          style,
        ]}
      />
      {secret ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t(shown ? 'field.hide' : 'field.show')} onPress={() => setShown(!shown)} style={({ pressed }) => [styles.eye, pressed && { opacity: 0.6 }]}>
          <Feather name={shown ? 'eye-off' : 'eye'} size={20} color={C.textMuted} />
        </Pressable>
      ) : null}
      </View>
      {error ? (
        <Text variant="hint" tone={C.danger} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="hint">{hint}</Text>
      ) : null}
    </View>
  );
});

const LARGE = 64;

const useStyles = themed(({ C }) => ({
  field: {
    gap: Spacing.one,
  },
  labelRow: {
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  label: {
    flexShrink: 1,
  },
  input: {
    minHeight: Tap.primary,
    borderRadius: Radius.tile,
    borderWidth: Border.thin,
    borderColor: C.border,
    backgroundColor: C.card,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    color: C.text,
    ...Type.body,
    fontSize: 16, // 16 or more, or iOS Safari zooms the page on focus in the web build
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  inputFocused: {
    borderColor: C.text,
    borderWidth: Border.selected,
  },
  multiline: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  inputError: {
    borderColor: C.danger,
  },
  prefixed: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: Tap.primary,
    borderRadius: Radius.tile,
    borderWidth: Border.thin,
    borderColor: C.border,
    backgroundColor: C.card,
    paddingStart: Spacing.three,
  },
  prefix: { fontSize: 16, color: C.textMuted, paddingEnd: Spacing.two, borderEndWidth: Border.thin, borderEndColor: C.border },
  // In a browser an input asks for twenty letters' room, and pushes past the box without the nought.
  inputBare: { flex: 1, minWidth: 0, borderWidth: 0, minHeight: Tap.primary - 2 },
  inputSecret: { flex: 1, minWidth: 0, borderWidth: 0, minHeight: Tap.primary - 2, paddingHorizontal: 0 },
  boxLarge: { minHeight: LARGE, paddingStart: Spacing.four - 4 },
  prefixLarge: { fontSize: 22, lineHeight: 30, paddingEnd: Spacing.three - 2 },
  inputLarge: { fontSize: 22, lineHeight: 28, letterSpacing: 0.6, minHeight: LARGE - 2 },
  eye: { width: Tap.primary, minHeight: Tap.min, alignItems: 'center', justifyContent: 'center' },
}));
