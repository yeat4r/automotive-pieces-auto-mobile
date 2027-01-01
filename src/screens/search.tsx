import { Feather } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, TextInput, useWindowDimensions, View, type TextInputInstance } from 'react-native';
import Animated, { interpolate, LayoutAnimationConfig, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { catalogueApi, jobsApi } from '@/api/catalogue';
import { ApiError, type ApiFailure } from '@/api/client';
import { searchApi, type SearchResult } from '@/api/search';
import { Dots } from '@/components/ui/dots';
import { Glass } from '@/components/ui/glass';
import { MakeLogo } from '@/components/ui/make-logo';
import { PartImage } from '@/components/ui/part-image';
import { Pill, PillGhost } from '@/components/ui/pill';
import { Rail } from '@/components/ui/rail';
import { Ghost } from '@/components/ui/skeleton';
import { Failed } from '@/components/ui/states';
import { VehicleBar } from '@/components/ui/vehicle-bar';
import { familyFor, IconSize, MaxContentWidth, Radius, Spacing, Tap } from '@/constants/theme';
import { useSearchBox } from '@/hooks/use-open-search';
import { useResource } from '@/hooks/use-resource';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import { jobFor } from '@/lib/jobs';
import { Ease, Move, Spring, timed } from '@/lib/motion';
import { track } from '@/services/analytics';
import { useGarage } from '@/store/garage';
import { useRecentSearches } from '@/store/recent-searches';
import { SearchIdle } from './search-idle';
import { SearchNone, SearchResults, SearchWaiting, TAKE, type Answer } from './search-results';

/** Long enough that a steady typist does not fire a request per letter. */
const DEBOUNCE_MS = 180;
/** An answer slower than this shows that it is on its way; a quick one would only flicker. */
const SLOW_MS = 450;
type State =
  | { status: 'idle' }
  | { status: 'loading'; previous: Answer | null }
  | { status: 'loaded'; answer: Answer }
  | { status: 'failed'; failure: ApiFailure };

/**
 * Recherche — the most important thing in a parts app.
 *
 * One screen for the box, the suggestions and the results, because on a
 * phone they are one act: type, glance, tap. The parts themselves are what
 * it suggests, from the second letter, straight under the box. Everything
 * else that could be meant — only what fits the car, a job, a family, a
 * maker — is one row of pills between the two, so that nothing stands in
 * the way of the first part. Pressing search does two more things: it keeps
 * the query, and it tells the shop's demand log when nothing was found.
 *
 * The field is the box that was pressed to get here: it goes up from where
 * that was to its place beside the way back, and what the page holds comes up
 * under it. The way back takes it down again (hooks/use-open-search).
 *
 * With a car in the garage every part carries its verdict against it, and
 * the line over the results names the car: a green tick means nothing unless
 * the customer can see what it is about.
 *
 * `mode=reference` is "J'ai la référence" from the home screen: the same
 * search, a placeholder that says what to type and a keyboard that does not
 * auto-correct GDB1330 into a word. `family` searches inside one family,
 * from its page, until its pill is taken off; what is not in it is looked
 * for in the whole shop, and said to be from there.
 */
export default function SearchScreen() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ q?: string; mode?: 'reference'; family?: string; familyName?: string }>();
  const reference = params.mode === 'reference';
  const engineId = useGarage((s) => s.active?.engineId);
  const recents = useRecentSearches();
  const loadFamilies = useCallback((signal: AbortSignal) => catalogueApi.families(signal), []);
  const families = useResource(loadFamilies);

  const [query, setQuery] = useState(params.q ?? '');
  const [attempt, setAttempt] = useState(0);
  const [inside, setInside] = useState(params.family ?? null);
  // Answers are filed under the question they answer (the text, the car, the
  // family, the attempt), and the screen's state is derived from that: a new
  // letter reads "loading" with the last results kept, from its first render.
  const [answered, setAnswered] = useState<{ for: string; value: { status: 'loaded'; answer: Answer } | { status: 'failed'; failure: ApiFailure } } | null>(null);
  const [last, setLast] = useState<Answer | null>(null);
  // "Compatibles" is for the search it was asked in: the next one starts with everything.
  const [narrowed, setNarrowed] = useState<string | null>(null);
  const [slow, setSlow] = useState<string | null>(null);
  const submitted = useRef(false);
  const input = useRef<TextInputInstance>(null);

  const trimmed = query.trim();
  const question = [trimmed, engineId ?? '', inside ?? '', attempt].join('|');
  const state: State = trimmed.length < 2 ? { status: 'idle' } : answered?.for === question ? answered.value : { status: 'loading', previous: last };
  const waiting = state.status === 'loading';

  // Live results, debounced. A pending request is aborted when the next
  // letter arrives, so a slow answer for "pla" can never overwrite the
  // answer for "plaquettes".
  useEffect(() => {
    if (trimmed.length < 2) return;
    const controller = new AbortController();
    const { signal } = controller;
    const pressed = submitted.current;
    submitted.current = false;

    const ask = async (): Promise<Answer> => {
      if (inside) {
        const here = await searchApi.query(trimmed, { engineId, take: TAKE, family: inside }, signal);
        if (here.products.length || here.families.length) return { data: here, outside: false };
      }
      return { data: await searchApi.query(trimmed, { engineId, take: TAKE, submitted: pressed }, signal), outside: inside !== null };
    };
    const timer = setTimeout(
      () => {
        const started = Date.now();
        ask()
          .then((answer) => {
            if (signal.aborted) return;
            setAnswered({ for: question, value: { status: 'loaded', answer } });
            setLast(answer);
            const { products, families: found, brands } = answer.data;
            track('search_query', { q: trimmed.slice(0, 80), results: products.length, vehicle: Boolean(engineId), submitted: pressed, latencyMs: Date.now() - started });
            if (!products.length && !found.length && !brands.length && (pressed || trimmed.length >= 4)) track('search_zero_results', { q: trimmed.slice(0, 80) });
          })
          .catch((err: unknown) => {
            if (signal.aborted) return;
            if (err instanceof Error && err.name === 'AbortError') return;
            setAnswered({ for: question, value: { status: 'failed', failure: err instanceof ApiError ? err.failure : { kind: 'offline' } } });
          });
      },
      pressed ? 0 : DEBOUNCE_MS,
    );
    const late = setTimeout(() => setSlow(question), SLOW_MS);

    return () => {
      clearTimeout(timer);
      clearTimeout(late);
      controller.abort();
    };
    // `question` is trimmed + engineId + inside + attempt, already listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question]);

  const search = (value = query) => {
    const q = value.trim();
    if (q.length < 2) return;
    recents.add(q);
    submitted.current = true;
    if (q === trimmed) setAttempt((n) => n + 1);
    else setQuery(q);
  };

  // The job these words name ("vidange", "freins"), when the shop has the parts for it.
  const named = jobFor(trimmed);
  const loadJobs = useCallback((signal: AbortSignal) => (named ? jobsApi.list(engineId, signal) : Promise.resolve([])), [named, engineId]);
  const jobs = useResource(loadJobs);
  const job = named && jobs.status === 'loaded' ? (jobs.data.find((j) => j.id === named) ?? null) : null;

  const answer = state.status === 'loaded' ? state.answer : state.status === 'loading' ? state.previous : null;
  const found = answer?.data ?? null;
  const fitting = found ? found.products.filter((p) => p.fitment === 'FITS').length : 0;
  const fitsOnly = narrowed === trimmed && fitting > 0;
  const nothing = state.status === 'loaded' && found !== null && !found.products.length && !found.families.length && !found.brands.length && !job;

  const family = inside
    ? { slug: inside, name: (families.status === 'loaded' ? families.data.find((f) => f.slug === inside)?.name : undefined) ?? params.familyName ?? '' }
    : null;
  const leave = () => {
    feel.tick();
    setInside(null);
  };
  const openFamily = (f: SearchResult['families'][number]) => {
    recents.add(trimmed);
    router.push({
      pathname: '/famille/[family]',
      params: { family: f.familySlug, familyName: f.parentName ?? f.name, ...(f.slug !== f.familySlug ? { subcategory: f.slug } : {}) },
    });
  };

  // Offered only when it would leave something out.
  const canNarrow = found !== null && fitting > 0 && fitting < found.products.length;
  // With no part to show, the families and the makers are the answer and stand in the list (SearchResults).
  const aside = state.status !== 'idle' && found !== null && found.products.length > 0;
  const pills = [
    family ? <Pill key="inside" label={family.name} off spoken={t('search.leaveFamily')} onPress={leave} testID="search-inside" /> : null,
    aside && canNarrow ? (
      <Pill
        key="fits"
        label={t('search.fits')}
        count={fitting}
        icon="check-circle"
        tone={C.success}
        selected={fitsOnly}
        hint={t('look.onlyFits')}
        onPress={() => setNarrowed(fitsOnly ? null : trimmed)}
        testID="search-fits"
      />
    ) : null,
    ...(aside
      ? [
          ...found.families.map((f) => <Pill key={f.slug} label={f.name} picture={<PartImage slug={f.familySlug} size={24} />} onPress={() => openFamily(f)} />),
          ...found.brands.map((b) => <Pill key={b.name} label={b.name} picture={<MakeLogo name={b.name} kind="parts" size={30} lifted={false} />} onPress={() => search(b.name)} />),
        ]
      : []),
  ].filter((pill) => pill !== null);
  // What stands over the list: the row keeps its place while the first answer is on its way.
  const over = pills.length ? 'pills' : state.status === 'idle' ? 'car' : state.status === 'loading' && !answer ? 'coming' : 'none';

  // Up from the box that was pressed, and back down to it.
  const { width } = useWindowDimensions();
  const [from] = useState(() => useSearchBox.getState().from);
  const up = useSharedValue(from ? 0 : 1);
  useEffect(() => {
    useSearchBox.setState({ from: null });
    up.set(withSpring(1, Spring.smooth));
  }, [up]);
  const edge = Math.max(0, (width - MaxContentWidth) / 2) + Spacing.three;
  const beside = Tap.min + Spacing.one;
  const travel = useAnimatedStyle(() => {
    if (!from) return {};
    const p = up.get();
    // What its two ends and its top still have to go.
    const left = from.x - edge - (rtl ? 0 : beside);
    const right = width - from.x - from.width - edge - (rtl ? beside : 0);
    return { marginLeft: interpolate(p, [0, 1], [left, 0]), marginRight: interpolate(p, [0, 1], [right, 0]), transform: [{ translateY: interpolate(p, [0, 1], [from.y + (from.height - Tap.primary) / 2 - insets.top - Spacing.two, 0]) }] };
  });
  const arrow = useAnimatedStyle(() => ({ opacity: interpolate(up.get(), [0.25, 1], [0, 1], 'clamp') }));
  const under = useAnimatedStyle(() => ({ opacity: interpolate(up.get(), [0.2, 0.9], [0, 1], 'clamp'), transform: [{ translateY: (1 - up.get()) * 36 }] }));
  const goBack = () => {
    if (from) up.set(withTiming(0, timed(220, Ease.inOut)));
    router.back();
  };

  const placeholder = family ? t('search.inside', { family: family.name }) : t(reference ? 'search.referencePlaceholder' : 'search.fieldHint');

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <Stack.Screen options={{ headerShown: false, animation: 'fade', animationDuration: 260 }} />

      {/* The box. A real input from the first frame, focused, so the
          keyboard is already up when the screen lands. */}
      <View style={[styles.column, styles.over]}>
        <View style={[styles.bar, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Animated.View style={arrow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('a11y.back')}
              onPress={goBack}
              hitSlop={6}
              style={({ pressed }) => [styles.back, pressed && { backgroundColor: C.surfacePressed }]}
            >
              <Feather name={rtl ? 'arrow-right' : 'arrow-left'} size={IconSize.large} color={C.text} />
            </Pressable>
          </Animated.View>

          <Animated.View style={[styles.travel, travel]}>
            <Glass tone="light" style={[styles.field, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <View style={styles.glyph}>
                {waiting && slow === question ? <Dots size={4} color={C.textMuted} /> : <Feather name="search" size={IconSize.medium} color={C.text} />}
              </View>
              <TextInput
                ref={input}
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={() => search()}
                autoFocus
                returnKeyType="search"
                autoCorrect={false}
                autoCapitalize={reference ? 'characters' : 'none'}
                placeholder={placeholder}
                placeholderTextColor={C.textFaint}
                accessibilityLabel={family || reference ? placeholder : t('search.placeholder')}
                style={[styles.input, { fontFamily: familyFor('body', rtl), textAlign: rtl ? 'right' : 'left', writingDirection: rtl ? 'rtl' : 'ltr' }]}
                testID="search-field"
              />
              {query ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('search.clear')}
                  onPress={() => {
                    setQuery('');
                    input.current?.focus();
                  }}
                  style={styles.clear}
                >
                  <Feather name="x-circle" size={IconSize.medium} color={C.textMuted} />
                </Pressable>
              ) : null}
            </Glass>
          </Animated.View>
        </View>
      </View>

      <Animated.View style={[styles.under, under]}>
        <LayoutAnimationConfig skipEntering>
          <Animated.View key={over} entering={Move.comes} exiting={over === 'coming' ? Move.melts : Move.goes}>
            {over === 'pills' ? (
              <Rail keyboardShouldPersistTaps="handled" style={styles.rail} contentContainerStyle={[styles.pills, { flexDirection: rtl ? 'row-reverse' : 'row' }]} testID="search-pills">
                {pills}
              </Rail>
            ) : over === 'car' ? (
              <View style={[styles.column, styles.vehicle]}>
                <VehicleBar />
              </View>
            ) : over === 'coming' ? (
              <Ghost style={[styles.column, styles.pills, styles.coming, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                {[88, 52, 74].map((w) => (
                  <PillGhost key={w} words={w} />
                ))}
              </Ghost>
            ) : (
              <View style={styles.noPills} />
            )}
          </Animated.View>
        </LayoutAnimationConfig>

        {/* One goes out as the next comes up in its place, and the wait holds under it. The first of them is the page itself, and comes with it. */}
        <LayoutAnimationConfig skipEntering>
          <Animated.View key={state.status === 'loading' ? (answer ? 'loaded' : 'loading') : nothing ? 'none' : state.status} entering={Move.comes} exiting={over === 'coming' ? Move.melts : Move.goes} style={styles.under}>
            {state.status === 'idle' ? (
              <SearchIdle reference={reference} family={family} families={families.status === 'loaded' ? families.data : []} onSearch={search} />
            ) : state.status === 'failed' ? (
              <Failed failure={state.failure} onRetry={() => setAttempt((n) => n + 1)} />
            ) : !answer ? (
              <SearchWaiting />
            ) : nothing ? (
              <SearchNone query={trimmed} didYouMean={answer.data.didYouMean} families={families.status === 'loaded' ? families.data : []} onSearch={search} />
            ) : (
              <SearchResults
                answer={answer}
                family={family}
                job={job}
                fitsOnly={fitsOnly}
                onSearch={search}
                onFamily={openFamily}
                onLeave={leave}
                onOpen={() => recents.add(trimmed)}
              />
            )}
          </Animated.View>
        </LayoutAnimationConfig>
      </Animated.View>
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  root: { flex: 1, backgroundColor: C.background },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three },
  bar: { alignItems: 'center', gap: Spacing.one, paddingTop: Spacing.two },
  back: { width: Tap.min, height: Tap.min, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill },
  // A capsule of liquid glass (components/ui/glass), as the tab bar is.
  // On its way up it passes over what the page holds.
  over: { zIndex: 2 },
  travel: { flex: 1 },
  under: { flex: 1 },
  field: { alignItems: 'center', gap: Spacing.two, minHeight: Tap.primary, paddingHorizontal: Spacing.three, borderRadius: Radius.pill },
  // As wide as either of the two it holds, so the words do not move when one takes the other's place.
  glyph: { width: 20, alignItems: 'center' },
  input: {
    flex: 1,
    // Without this a web <input> keeps its intrinsic ~20-character width and
    // refuses to shrink, which pushed the row 3pt past a 320pt screen.
    minWidth: 0,
    minHeight: Tap.primary - 4,
    fontSize: 16,
    color: C.text,
    // The field is always the one in focus on this screen, with its caret.
    // The browser's outline drew a second, gold rectangle inside the pill.
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  // A full 44pt target, not 32 plus hitSlop: hitSlop does not exist for a
  // mouse or a screen reader's focus ring, and the floor is the floor.
  clear: { width: Tap.min, height: Tap.min, alignItems: 'center', justifyContent: 'center' },
  vehicle: { paddingVertical: Spacing.two },
  rail: { flexGrow: 0, flexShrink: 0, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  pills: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingTop: 10, paddingBottom: 6 },
  coming: { overflow: 'hidden' },
  noPills: { height: Spacing.two },
}));
