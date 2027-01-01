import { Feather } from '@expo/vector-icons';
import { Redirect, Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInLeft, FadeInRight, FadeOutLeft, FadeOutRight, LinearTransition, ReduceMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Arrive, useArrival } from '@/components/arrive';
import { Clock } from '@/components/clock';
import { HeadLogo } from '@/components/head-logo';
import { RoadPhoto } from '@/components/road-photo';
import { Button } from '@/components/ui/button';
import { Pill } from '@/components/ui/pill';
import { StepDots } from '@/components/ui/step-dots';
import { Text } from '@/components/ui/text';
import { Brand, familyFor, MaxContentWidth, Radius, Spacing, Tap } from '@/constants/theme';
import { AccountIcon } from '@/illustrations/account-icons';
import { NavCar } from '@/illustrations/vehicle';
import { localeMeta, locales } from '@/i18n/locales';
import { useI18n } from '@/i18n/provider';
import { track } from '@/services/analytics';
import { useAccount } from '@/store/account';
import { Ease, Spring, timed } from '@/lib/motion';
import { useOnboarding } from '@/store/onboarding';

/** The hour of each step: the end of the day, dusk, night with the headlights on. */
const HOURS = [0, 0.55, 1];

/**
 * Bienvenue — the first launch, in three short steps and never again, on
 * black, under the shop's photograph of the road (components/road-photo): it
 * gets from evening to night while the steps are taken, and the car puts its
 * headlights on at the one that asks for theirs.
 *
 *   1. What the app does, in four short true lines. The third one says that
 *      the shop may not have checked a part yet, because that is the normal
 *      case in this catalogue (BRIEF.md §8) and the app is built around it.
 *   2. An account — optional, and said to be. "Continuer sans compte" is the
 *      primary button: nobody is steered into registering before they have
 *      seen a single part.
 *   3. The car, which is what makes every later screen useful — or "Plus
 *      tard".
 *
 * No permission is asked here. The camera and photos are asked for on the
 * screen that uses them, when the customer has just tapped the thing that
 * needs them. "Passer" is on every step.
 */
export default function WelcomeScreen() {
  const { t, rtl, locale, setLocale } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const finish = useOnboarding((s) => s.finish);
  const signedIn = useAccount((s) => s.status === 'signedIn');
  const [step, setStep] = useState(0);
  // Read once, on arrival: somebody who has already been through it and
  // comes back (a back gesture, a stale link) goes home. Not re-read while
  // the steps run, or finishing would race the navigation it starts.
  const [alreadyDone] = useState(() => useOnboarding.getState().done);

  useEffect(() => {
    if (!alreadyDone) track('onboarding_started');
  }, [alreadyDone]);

  const done = (next: 'home' | 'picker' | 'vin', how: string) => {
    finish();
    track('onboarding_completed', { how, signedIn });
    router.replace('/');
    if (next === 'picker') router.push('/garage/ajouter');
    if (next === 'vin') router.push('/garage/vin');
  };

  const { width, height } = useWindowDimensions();
  // An iPhone SE: smaller words, so that all of them show.
  const small = height < 640;
  const hour = useSharedValue(HOURS[0]);
  useEffect(() => {
    hour.set(withTiming(HOURS[step], timed(1200, Ease.inOut)));
  }, [step, hour]);
  // The road takes what the words leave, the same at every step so it never jumps.
  const [room, setRoom] = useState(Math.round(height * 0.4));
  // The first step has the most to say: what it takes is what the other two stand in.
  const [floor, setFloor] = useState(small ? 0 : PANEL);
  // The first step comes up piece by piece behind the launch screen; the next ones come in from the side.
  const arrival = useArrival('welcome');

  if (alreadyDone) return <Redirect href="/" />;

  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const last = step === 2;
  const asks = step === 1 && !signedIn;
  const lines: { icon: React.ComponentProps<typeof Feather>['name'] | 'car' | 'cash'; text: string }[] = [
    { icon: 'car', text: t('welcome.v1') },
    { icon: 'search', text: t('welcome.v2') },
    { icon: 'check-circle', text: t('welcome.v3') },
    { icon: 'cash', text: t('welcome.v4') },
  ];

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <Clock style="light" />
      <View style={styles.window} onLayout={(e) => setRoom(Math.round(e.nativeEvent.layout.height))}>
        {room > 60 ? <RoadPhoto width={width} height={room + OVERLAP} hour={hour} lit={step === 2} mirrored={rtl} /> : null}
        {/* Dark under the clock and the shop's white name, and the road running into the black the words are on. */}
        <View style={styles.shade} pointerEvents="none" />
        <View style={styles.floor} pointerEvents="none" />
        <View style={[styles.column, styles.top, { flexDirection: rtl ? 'row-reverse' : 'row', top: insets.top + Spacing.two }]}>
          <HeadLogo width={176} height={32} />
          <Pressable accessibilityRole="button" onPress={() => done('home', `skip-${step + 1}`)} style={styles.skip} hitSlop={8}>
            <Text style={[styles.skipText, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('welcome.skip')}</Text>
          </Pressable>
        </View>
      </View>

      <View
        style={[styles.panel, { minHeight: floor, paddingBottom: insets.bottom + Spacing.three }]}
        onLayout={(e) => {
          const tall = Math.round(e.nativeEvent.layout.height);
          if (step === 0) setFloor((f) => Math.max(f, tall));
        }}
      >
        <ScrollView style={styles.flex} contentContainerStyle={styles.scroll} bounces={false}>
          <Animated.View key={step} exiting={(rtl ? FadeOutRight : FadeOutLeft).duration(150).easing(Ease.inOut).reduceMotion(ReduceMotion.System)} style={styles.column}>
            {step === 0 ? (
              <>
                {/* The language before anything else is read. The phone's
                    language picked one already (French, or Arabic); this is
                    the one-tap correction, not a question. */}
                <Arrive by={arrival} order={1}>
                  <View style={[styles.langs, small && styles.langsSmall, { flexDirection: rtl ? 'row-reverse' : 'row' }]} accessibilityRole="radiogroup">
                    {locales.map((l) => (
                      <Pill key={l} as="answer" label={localeMeta[l].label} arabic={l === 'ar'} selected={l === locale} onPress={() => setLocale(l)} look={LANGUAGE} />
                    ))}
                  </View>
                </Arrive>
                <Arrive by={arrival} order={1.7}>
                  <Text style={[styles.title, small && styles.titleSmall, align, { fontFamily: familyFor('headingStrong', rtl) }]} accessibilityRole="header">
                    {t('look.slogan1')} {t('look.slogan2')}
                    <Text style={[styles.title, small && styles.titleSmall, styles.accent, { fontFamily: familyFor('headingStrong', rtl) }]}>{t('look.slogan2Accent')}</Text>
                  </Text>
                </Arrive>
                <View style={[styles.lines, small && styles.linesSmall]}>
                  {lines.map((l, i) => (
                    <Arrive key={l.icon} by={arrival} order={2.4 + i * 0.6} style={[styles.line, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                      <View style={styles.lineIcon}>
                        {l.icon === 'car' ? <NavCar size={16} color="#000000" /> : l.icon === 'cash' ? <AccountIcon name="cash" size={16} color="#000000" weight={2} /> : <Feather name={l.icon} size={16} color="#000000" />}
                      </View>
                      <Text style={[styles.lineText, align, { fontFamily: familyFor('body', rtl) }]}>{l.text}</Text>
                    </Arrive>
                  ))}
                </View>
              </>
            ) : (
              <>
                <Animated.View entering={coming(rtl, 90)}>
                  <Text style={[styles.title, small && styles.titleSmall, align, { fontFamily: familyFor('headingStrong', rtl) }]} accessibilityRole="header">
                    {t(step === 1 ? 'welcome.accountTitle' : 'welcome.carTitle')}
                  </Text>
                </Animated.View>
                <Animated.View entering={coming(rtl, 150)}>
                  <Text style={[styles.body, align, { fontFamily: familyFor('body', rtl) }]}>{t(step === 1 ? 'welcome.accountWhy' : 'welcome.carWhy')}</Text>
                </Animated.View>
              </>
            )}
          </Animated.View>
        </ScrollView>

        <Arrive by={arrival} order={5} style={[styles.column, styles.actions]}>
          {/* The dots and the gold button are the same ones all along: they make room for what comes under them. */}
          <Animated.View layout={gliding} style={styles.dots}>
            <StepDots count={3} at={step} color={Brand.gold500} quiet="#48484a" label={t('welcome.step', { n: step + 1 })} />
          </Animated.View>
          <Animated.View layout={gliding}>
            <Button label={t(asks ? 'welcome.guest' : last ? 'look.changeVehicle' : 'welcome.start')} onPress={() => (last ? done('picker', 'picker') : setStep(step + 1))} />
          </Animated.View>
          {asks || last ? (
            <Animated.View layout={gliding} entering={FadeIn.delay(90).duration(260).reduceMotion(ReduceMotion.System)}>
              <Button
                label={t(last ? 'welcome.vin' : 'auth.signIn')}
                variant="secondary"
                onPress={() => {
                  if (last) return done('vin', 'vin');
                  // On the way back from signing in, the car is next.
                  setStep(2);
                  router.push('/compte/connexion');
                }}
              />
            </Animated.View>
          ) : null}
          {last ? (
            <Animated.View entering={FadeIn.delay(150).duration(260).reduceMotion(ReduceMotion.System)}>
              <Pressable accessibilityRole="button" onPress={() => done('home', 'later')} style={styles.later}>
                <Text style={[styles.skipText, { fontFamily: familyFor('bodySemi', rtl), textAlign: 'center' }]}>{t('welcome.later')}</Text>
              </Pressable>
            </Animated.View>
          ) : null}
        </Arrive>
      </View>
    </View>
  );
}

/** What makes room as the buttons go from one to three. */
const gliding = LinearTransition.springify(Spring.smooth.duration).dampingRatio(1).reduceMotion(ReduceMotion.System);
/** The next step's words come in from the side the finger would pull them from, as the last one's leave by the other. */
const coming = (rtl: boolean, after: number) => (rtl ? FadeInLeft : FadeInRight).delay(after).duration(460).easing(Ease.settle).reduceMotion(ReduceMotion.System);

/** The languages, on black whatever the hour. */
const LANGUAGE = { ground: '#1c1c1e', chosen: Brand.white, words: '#ebebf0', onChosen: '#000000' };

/** What the panel takes of the road. */
const OVERLAP = Radius.sheet;
/** The words of the first step and its button: the panel's height at all three, so the road above it never moves. */
const PANEL = 440;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.four },
  flex: { flex: 1 },
  window: { flex: 1, minHeight: 120, overflow: 'visible' },
  shade: { position: 'absolute', top: 0, left: 0, right: 0, height: 132, backgroundImage: 'linear-gradient(180deg, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.34) 54%, rgba(0,0,0,0) 100%)' },
  floor: { position: 'absolute', bottom: -OVERLAP, left: 0, right: 0, height: 190, backgroundImage: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.5) 48%, rgba(0,0,0,0.92) 82%, #000000 100%)' },
  top: { position: 'absolute', alignItems: 'center', justifyContent: 'space-between' },
  skip: { minHeight: Tap.min, minWidth: Tap.min, justifyContent: 'center', alignItems: 'center' },
  skipText: { fontSize: 15, color: '#ebebf0' },
  panel: { flexShrink: 1 },
  scroll: { paddingTop: Spacing.two, paddingBottom: Spacing.three },
  title: { fontSize: 30, lineHeight: 36, letterSpacing: -0.4, color: Brand.white },
  titleSmall: { fontSize: 24, lineHeight: 29 },
  accent: { color: Brand.gold500 },
  body: { fontSize: 17, lineHeight: 25, color: '#c7c7cc', marginTop: Spacing.three },
  lines: { marginTop: Spacing.three, gap: 12 },
  linesSmall: { marginTop: 12, gap: 6 },
  line: { alignItems: 'center', gap: 12 },
  lineText: { flex: 1, fontSize: 15, lineHeight: 20, color: '#ebebf0' },
  lineIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: Brand.gold500, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: Spacing.three },
  dots: { alignItems: 'center', marginBottom: Spacing.one },
  later: { minHeight: Tap.min, justifyContent: 'center' },
  langs: { gap: Spacing.two, flexWrap: 'wrap', marginBottom: Spacing.three },
  langsSmall: { gap: 6, marginBottom: 12 },
});
