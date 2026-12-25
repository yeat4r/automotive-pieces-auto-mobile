import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, useWindowDimensions, View, type TextInputInstance } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { accountApi } from '@/api/account';
import { ApiError, type ApiFailure } from '@/api/client';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Text } from '@/components/ui/text';
import { PhoneSignIn } from '@/components/phone-sign-in';
import { RoadScene } from '@/components/road-scene';
import { familyFor, MaxContentWidth, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useKeyboardUp } from '@/hooks/use-keyboard-up';
import { useShopSettings } from '@/hooks/use-shop-settings';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { fieldProblem, isEmail, signupProblems, type SignupField } from '@/lib/account';
import { useAccount } from '@/store/account';

type Mode = 'signin' | 'signup' | 'forgot';
type Method = 'phone' | 'email';

/**
 * Sign in, create an account, or ask for a new password — one screen, three
 * modes, because they are one decision for the customer ("I want my
 * account") and switching between them should not lose what was typed.
 *
 * One line says what an account is for; from the basket (`then=checkout`),
 * that ordering takes one.
 *
 * A new password is chosen on the website's reset page, from the e-mailed
 * link — one reset flow for both front doors, not two.
 *
 * When the shop can send texts, a code by SMS comes first (components/
 * phone-sign-in): no password to remember, and a number with no account
 * opens one on the way. The e-mail and password stay one tap away.
 */
export default function SignInScreen() {
  const { C } = useTheme();
  const styles = useStyles();
  // `then=checkout`: sent from the cart, which needs an account; signed in, the order goes on.
  const params = useLocalSearchParams<{ mode?: Mode; then?: string }>();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const signIn = useAccount((s) => s.signIn);
  const signUp = useAccount((s) => s.signUp);

  const [mode, setMode] = useState<Mode>(params.mode === 'signup' || params.mode === 'forgot' ? params.mode : 'signin');
  const settings = useShopSettings();
  const phoneCode = settings.status === 'loaded' && settings.data.auth?.phoneCode === true;
  const [chosen, setChosen] = useState<Method | null>(params.mode === 'signup' || params.mode === 'forgot' ? 'email' : null);
  // Phone first when the shop can text a code; until the settings answer, e-mail.
  const method: Method = chosen ?? (phoneCode ? 'phone' : 'email');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<SignupField, DictKey>>>({});
  const [error, setError] = useState<DictKey | null>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const switchTo = (next: Mode) => {
    setMode(next);
    setErrors({});
    setError(null);
    setSent(false);
  };

  const general = (failure: ApiFailure): DictKey =>
    failure.kind === 'rateLimited'
      ? 'auth.err.rateLimited'
      : failure.kind === 'offline' || failure.kind === 'timeout'
        ? 'state.offlineBody'
        : 'state.serverBody';

  const done = () => {
    // The welcome is the moment drawn over the app (components/auth-moment).
    // From the cart, the checkout comes next — in place of this screen, so
    // "back" from it is the cart. Only that one destination: the parameter
    // never names a path.
    if (params.then === 'checkout') router.replace('/commande/livraison');
    // Opened from a link there is nothing to go back to.
    else if (router.canGoBack()) router.back();
    else router.replace('/compte');
  };

  const submit = async () => {
    setError(null);
    if (mode === 'forgot') {
      if (!isEmail(email)) return setErrors({ email: 'checkout.err.email' });
      setErrors({});
      setBusy(true);
      try {
        await accountApi.requestReset(email);
        setSent(true);
      } catch (err) {
        setError(general(err instanceof ApiError ? err.failure : { kind: 'offline' }));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'signup') {
      const problems = signupProblems({ name, email, phone, password });
      setErrors(problems);
      if (Object.keys(problems).length) return;
    } else {
      const problems: Partial<Record<SignupField, DictKey>> = {};
      if (!isEmail(email)) problems.email = 'checkout.err.email';
      if (!password) problems.password = 'auth.err.password';
      setErrors(problems);
      if (Object.keys(problems).length) return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') await signUp({ name, email, phone, password });
      else await signIn(email, password);
      done();
    } catch (err) {
      const failure: ApiFailure = err instanceof ApiError ? err.failure : { kind: 'offline' };
      if (failure.kind === 'unauthorized') setError('auth.err.wrong');
      else if (failure.kind === 'invalid') {
        const problem = fieldProblem(failure.field, failure.reason);
        if (problem) setErrors({ [problem.field]: problem.key });
        else setError('state.serverBody');
      } else setError(general(failure));
      setBusy(false);
    }
  };

  const title = mode === 'signup' && method === 'email' ? t('auth.signUp') : mode === 'forgot' && method === 'email' ? t('auth.forgotTitle') : t('auth.signIn');
  const err = (f: SignupField) => (errors[f] ? t(errors[f]!) : null);

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title }} />
      <ScrollView keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <Road />
          {/* Whichever way they sign in: what an account is for. */}
          <Text variant="body" tone={C.text} style={{ textAlign: rtl ? 'right' : 'left' }}>
            {mode === 'forgot' && method === 'email' ? t('auth.forgotWhy') : t(params.then === 'checkout' ? 'auth.whyOrder' : 'auth.why')}
          </Text>

          {phoneCode ? (
            <View style={[styles.switch, { flexDirection: rtl ? 'row-reverse' : 'row' }]} accessibilityRole="tablist">
              {(['phone', 'email'] as const).map((m) => (
                <Pressable
                  key={m}
                  accessibilityRole="tab"
                  aria-selected={method === m}
                  onPress={() => {
                    setChosen(m);
                    setError(null);
                    setErrors({});
                  }}
                  style={[styles.switchItem, method === m && styles.switchOn]}
                  testID={`auth-method-${m}`}
                >
                  <Text style={[styles.switchText, { fontFamily: familyFor('bodySemi', rtl) }, method === m && styles.switchTextOn]}>
                    {t(m === 'phone' ? 'auth.byPhone' : 'auth.byEmail')}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {method === 'phone' ? (
            <PhoneSignIn onDone={done} />
          ) : (
            <>
              {mode === 'signup' ? (
                <FormField
                  label={t('auth.name')}
                  value={name}
                  onChangeText={setName}
                  autoComplete="name"
                  textContentType="name"
                  maxLength={80}
                  error={err('name')}
                />
              ) : null}

              <FormField
                label={t('auth.email')}
                placeholder="nom@exemple.tn"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType={mode === 'signup' ? 'emailAddress' : 'username'}
                maxLength={200}
                error={err('email')}
                ltr
                onSubmitEditing={() => (mode === 'forgot' ? submit() : passwordRef.current?.focus())}
              />

              {mode === 'signup' ? (
                <FormField
                  label={t('auth.phone')}
                  placeholder="22 334 455"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  textContentType="telephoneNumber"
                  maxLength={30}
                  error={err('phone')}
                  ltr
                />
              ) : null}

              {mode !== 'forgot' ? (
                <FormField
                  ref={passwordRef}
                  label={t('auth.password')}
                  hint={mode === 'signup' ? t('auth.passwordHint') : null}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  textContentType={mode === 'signup' ? 'newPassword' : 'password'}
                  maxLength={72}
                  error={err('password')}
                  ltr
                  onSubmitEditing={submit}
                />
              ) : null}

              {error ? (
                <Text variant="hint" tone={C.danger} accessibilityLiveRegion="assertive">
                  {t(error)}
                </Text>
              ) : null}
              {sent ? (
                <Text variant="body" tone={C.success} accessibilityLiveRegion="polite">
                  {t('auth.forgotSent')}
                </Text>
              ) : null}

              <Button
                label={mode === 'signup' ? t('auth.signUp') : mode === 'forgot' ? t('auth.forgotSend') : t('auth.signIn')}
                onPress={submit}
                loading={busy}
              />

              <View style={styles.links}>
                {mode === 'signin' ? (
                  <>
                    <Link label={t('auth.forgot')} onPress={() => switchTo('forgot')} rtl={rtl} />
                    <Link label={t('auth.noAccount')} onPress={() => switchTo('signup')} rtl={rtl} />
                  </>
                ) : mode === 'signup' ? (
                  <Link label={t('auth.haveAccount')} onPress={() => switchTo('signin')} rtl={rtl} />
                ) : (
                  <Link label={t('auth.back')} onPress={() => switchTo('signin')} rtl={rtl} />
                )}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** The window on the road, and how much of the asphalt in front stays under its edge: the sky is worth more. */
const ROAD = 164;
const UNDER = 46;

/**
 * The shop's road over the form, at the app's own hour: noon by day, the
 * headlights on by night. It gives its room back as soon as somebody types.
 */
function Road() {
  const { dark } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const width = Math.min(useWindowDimensions().width, MaxContentWidth) - Spacing.three * 2;
  const typing = useKeyboardUp();
  const hour = useSharedValue(dark ? 1 : 0);
  useEffect(() => {
    hour.set(withTiming(dark ? 1 : 0, { duration: 700, reduceMotion: ReduceMotion.System }));
  }, [dark, hour]);
  const open = useSharedValue(1);
  useEffect(() => {
    open.set(withTiming(typing ? 0 : 1, { duration: 240, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }));
  }, [typing, open]);
  // The column's own gap closes with it.
  const room = useAnimatedStyle(() => ({ height: ROAD * open.get(), opacity: open.get(), marginBottom: -Spacing.three * (1 - open.get()) }));
  return (
    <Animated.View style={[styles.road, room]}>
      <RoadScene width={width} height={ROAD + UNDER} hour={hour} lit={dark} mirrored={rtl} />
    </Animated.View>
  );
}

function Link({ label, onPress, rtl }: { label: string; onPress: () => void; rtl: boolean }) {
  const { C } = useTheme();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
      <Text style={{ fontFamily: familyFor('bodySemi', rtl), fontSize: 15, color: C.text, textDecorationLine: 'underline', textAlign: 'center' }}>
        {label}
      </Text>
    </Pressable>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
  scroll: { paddingBottom: Spacing.six },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.three,
  },
  road: { borderRadius: Radius.sheet, overflow: 'hidden' },
  links: { gap: Spacing.one, alignItems: 'center' },
  switch: { padding: 4, gap: 4, borderRadius: Radius.pill, backgroundColor: C.surface },
  switchItem: { flex: 1, minHeight: Tap.min, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill },
  switchOn: { backgroundColor: C.raised, ...Elevation.resting },
  switchText: { fontSize: 15, color: C.textMuted },
  switchTextOn: { color: C.text },
  link: { minHeight: Tap.min, justifyContent: 'center', paddingHorizontal: Spacing.two },
}));
