import { Stack, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, useWindowDimensions, View, type TextInputInstance } from 'react-native';
import Animated, { LayoutAnimationConfig, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { accountApi } from '@/api/account';
import { ApiError, type ApiFailure } from '@/api/client';
import { Clock } from '@/components/clock';
import { PhoneSignIn } from '@/components/phone-sign-in';
import { RoadPhoto } from '@/components/road-photo';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { PageTitle } from '@/components/ui/page-title';
import { PhotoBack } from '@/components/ui/photo-back';
import { Text } from '@/components/ui/text';
import { TextLink } from '@/components/ui/text-link';
import { Radius, Spacing } from '@/constants/theme';
import { useKeyboardHeight } from '@/hooks/use-keyboard-up';
import { useShopSettings } from '@/hooks/use-shop-settings';
import { themed, useTheme } from '@/hooks/use-theme';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { fieldProblem, isEmail, signupProblems, type SignupField } from '@/lib/account';
import { Ease, Move, Spring, timed } from '@/lib/motion';
import { useAccount } from '@/store/account';

type Mode = 'signin' | 'signup' | 'forgot';
type Method = 'phone' | 'email';

/**
 * Sign in, create an account, or ask for a new password — one page, because
 * they are one decision for the customer ("I want my account") and switching
 * between them should not lose what was typed.
 *
 * It opens on the shop's road, whole and from edge to edge, as the welcome
 * and Apparence do, and asks one question on the sheet over it. The road
 * gives way to the keyboard, and never altogether (the phone-number sign-in
 * of Open UI 1085260209).
 *
 * When the shop can send texts, a code by SMS comes first (components/
 * phone-sign-in): no password to remember, and a number with no account
 * opens one on the way. The e-mail and password stay one tap away.
 *
 * One line says what an account is for; from the basket (`then=checkout`),
 * that ordering takes one. A new password is chosen on the website's reset
 * page, from the e-mailed link — one reset flow for both front doors.
 */
export default function SignInScreen() {
  const { C } = useTheme();
  const styles = useStyles();
  // `then=checkout`: sent from the cart, which needs an account; signed in, the order goes on.
  const params = useLocalSearchParams<{ mode?: Mode; then?: string }>();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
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
  const [below, setBelow] = useState(0);
  const passwordRef = useRef<TextInputInstance>(null);

  const clean = () => {
    setErrors({});
    setError(null);
    setSent(false);
  };
  const switchTo = (next: Mode) => {
    setMode(next);
    clean();
  };
  const choose = (next: Method) => {
    setChosen(next);
    clean();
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
  // Whichever way they sign in: what an account is for.
  const why = t(params.then === 'checkout' ? 'auth.whyOrder' : 'auth.why');
  const err = (f: SignupField) => (errors[f] ? t(errors[f]!) : null);

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ title, headerShown: false }} />
      {/* The clock is on the photograph, which is dark at the top at any hour. */}
      {focused ? <Clock style="light" /> : null}
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView bounces={false} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
          <Road below={below} />
          <View style={styles.panel}>
            <View style={[styles.column, { paddingBottom: insets.bottom + Spacing.three }]} onLayout={(e) => setBelow(Math.round(e.nativeEvent.layout.height))}>
              <LayoutAnimationConfig skipEntering>
                <Animated.View key={method === 'phone' ? 'phone' : mode} entering={Move.follows} exiting={Move.goes} style={styles.step}>
                  {method === 'phone' ? (
                    <PhoneSignIn onDone={done} page={{ why, foot: <TextLink label={t('auth.byEmail')} onPress={() => choose('email')} testID="auth-method-email" /> }} />
                  ) : (
                    <>
                      <PageTitle title={title} under={mode === 'forgot' ? t('auth.forgotWhy') : why} />
                      {mode === 'signup' ? (
                        <FormField
                          label={t('auth.name')}
                          value={name}
                          onChangeText={setName}
                          autoCapitalize="words"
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
                          secret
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
                      {mode === 'signin' ? <TextLink label={t('auth.forgot')} onPress={() => switchTo('forgot')} style={[styles.forgot, { alignSelf: rtl ? 'flex-start' : 'flex-end' }]} /> : null}

                      {error ? (
                        <Text variant="hint" tone={C.danger} accessibilityLiveRegion="assertive" style={{ textAlign: rtl ? 'right' : 'left' }}>
                          {t(error)}
                        </Text>
                      ) : null}
                      {sent ? (
                        <Text variant="body" tone={C.success} accessibilityLiveRegion="polite" style={{ textAlign: rtl ? 'right' : 'left' }}>
                          {t('auth.forgotSent')}
                        </Text>
                      ) : null}

                      <Button label={mode === 'signup' ? t('auth.signUp') : mode === 'forgot' ? t('auth.forgotSend') : t('auth.signIn')} onPress={submit} loading={busy} />

                      <View style={styles.links}>
                        {mode === 'signin' ? (
                          <TextLink label={t('auth.noAccount')} onPress={() => switchTo('signup')} />
                        ) : mode === 'signup' ? (
                          <TextLink label={t('auth.haveAccount')} onPress={() => switchTo('signin')} />
                        ) : (
                          <TextLink label={t('auth.back')} onPress={() => switchTo('signin')} />
                        )}
                        {phoneCode ? <TextLink label={t('auth.sendCode')} onPress={() => choose('phone')} testID="auth-method-phone" /> : null}
                      </View>
                    </>
                  )}
                </Animated.View>
              </LayoutAnimationConfig>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <PhotoBack otherwise="/compte" />
    </View>
  );
}

/** What the sheet takes of the road. */
const OVERLAP = Spacing.four;
/** Where the car is in its photograph, from the top (components/road-photo). */
const CAR = 0.56;

/**
 * The shop's road over the form, at the app's own hour: noon by day, the
 * headlights on by night. It takes what the form and the keyboard leave, with
 * the car always in the middle of what is seen of it.
 */
function Road({ below }: { /** How tall the form is. */ below: number }) {
  const { dark } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const most = Math.round(Math.max(200, Math.min(width * 1.25, height * 0.56)));
  const least = insets.top + 84;
  const room = Math.round(Math.max(least, Math.min(most, height - keyboard - below + OVERLAP)));
  // In a browser window wider than it is tall, the road keeps its proportions in the middle of the page.
  const across = Math.min(width, Math.round(most * 2.4));

  const hour = useSharedValue(dark ? 1 : 0);
  useEffect(() => {
    hour.set(withTiming(dark ? 1 : 0, timed(900, Ease.inOut)));
  }, [dark, hour]);

  const tall = useSharedValue(room);
  const measured = useRef(false);
  useEffect(() => {
    // The form is known only once it is laid out: the road is at its place from the start, and moves from there.
    tall.set(measured.current ? withSpring(room, Spring.smooth) : room);
    if (below) measured.current = true;
  }, [room, below, tall]);

  const top = insets.top;
  const window = useAnimatedStyle(() => ({ height: tall.get() }));
  const photo = useAnimatedStyle(() => {
    const h = tall.get();
    const middle = (top + h - OVERLAP) / 2;
    return { transform: [{ translateY: Math.max(h - most, Math.min(0, middle - most * CAR)) }] };
  });
  return (
    <Animated.View style={[styles.road, window]}>
      <Animated.View style={[{ width: across, height: most }, photo]}>
        <RoadPhoto width={across} height={most} hour={hour} lit={dark} mirrored={rtl} />
      </Animated.View>
    </Animated.View>
  );
}

const useStyles = themed(({ C }) => ({
  root: { flex: 1, backgroundColor: C.background },
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },
  road: { overflow: 'hidden', alignItems: 'center', backgroundColor: '#000000' },
  panel: { flexGrow: 1, marginTop: -OVERLAP, borderTopLeftRadius: Radius.sheet, borderTopRightRadius: Radius.sheet, backgroundColor: C.background },
  // A form as wide as a tablet is a form nobody can read across.
  column: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: Spacing.three, paddingTop: Spacing.four },
  step: { gap: Spacing.three },
  forgot: { paddingHorizontal: 0, marginTop: -Spacing.three, marginBottom: -Spacing.two },
  links: { alignItems: 'center' },
}));

export { RouteError as ErrorBoundary } from '@/components/ui/route-error';
