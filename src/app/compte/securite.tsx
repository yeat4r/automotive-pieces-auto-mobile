import { Feather } from '@expo/vector-icons';
import { Redirect, Stack, useRouter } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { accountApi, type SignedInDevice } from '@/api/account';
import { ApiError, type ApiFailure } from '@/api/client';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Group } from '@/components/ui/group';
import { Skeleton } from '@/components/ui/skeleton';
import { Failed } from '@/components/ui/states';
import { Text } from '@/components/ui/text';
import { familyFor, IconSize, MaxContentWidth, Radius, Spacing, Tap } from '@/constants/theme';
import { useResource } from '@/hooks/use-resource';
import { useShopSettings } from '@/hooks/use-shop-settings';
import { themed, useTheme } from '@/hooks/use-theme';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { LockedPhoneArt } from '@/illustrations/lock-art';
import { PASSWORD_MIN, passwordProblem } from '@/lib/account';
import { tunisianDigits } from '@/lib/checkout';
import { ltr, shortDate } from '@/lib/format';
import { feel } from '@/lib/haptics';
import { Spring } from '@/lib/motion';
import { accountToken, useAccount } from '@/store/account';
import { useToast } from '@/store/toast';

/**
 * Connexion et sécurité — who is in my account, and how one gets in.
 *
 * It opens on the answer to the worry that brings people here: only this
 * phone is signed in, or how many others are. Then the ways in, one row
 * each: the e-mail, the password, the number that receives a code. A row
 * opens on its own sheet, and what a change does is said there, where it is
 * decided. Then the other phones, when there are some, each with its way out.
 *
 * The password is changed with the current one (an unlocked phone is not
 * enough); the shop then signs out every other phone, staff session and
 * website sign-in, and this phone stays in. The list is the shop's, not the
 * phone's memory: each phone as it named itself at sign-in. One signed in
 * before the app sent its name says so rather than guessing one.
 */
export default function SecurityScreen() {
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const status = useAccount((s) => s.status);
  const account = useAccount((s) => s.account);
  const signOut = useAccount((s) => s.signOut);
  const toast = useToast((s) => s.show);
  const settings = useShopSettings();
  const [open, setOpen] = useState<'password' | 'phone' | null>(null);
  // A form is a new one each time its sheet comes up, and keeps what is on it while the sheet goes down.
  const [round, setRound] = useState(0);
  const ask = (what: 'password' | 'phone') => {
    setRound((n) => n + 1);
    setOpen(what);
  };
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback((signal: AbortSignal) => {
    const token = accountToken();
    if (!token) return Promise.reject(new ApiError({ kind: 'unauthorized' }, 'not signed in'));
    return accountApi.devices(token, signal);
  }, []);
  const devices = useResource(load);
  // The list after a change here: re-read quietly (it stays on screen meanwhile).
  const refresh = () => {
    if (devices.status === 'loaded') void devices.reload();
    else if (devices.status === 'failed') devices.retry();
  };

  // This phone was signed out from somewhere else: it is signed out here too.
  const lapsed = async (failure: ApiFailure) => {
    if (failure.kind !== 'unauthorized') return false;
    await signOut();
    return true;
  };

  const signOutDevice = async (id?: string) => {
    const token = accountToken();
    if (!token) return;
    setBusyId(id ?? 'others');
    try {
      const { revoked } = await accountApi.signOutDevice(token, id);
      feel.done();
      toast({ message: id ? t('security.signedOutOne') : t('security.signedOutOthers', { n: revoked }), tone: 'success' });
      refresh();
    } catch (err) {
      const failure: ApiFailure = err instanceof ApiError ? err.failure : { kind: 'offline' };
      if (!(await lapsed(failure))) {
        // Already gone (signed out on that phone meanwhile): the list catches up.
        if (failure.kind === 'notFound') refresh();
        else toast({ message: t(failure.kind === 'offline' || failure.kind === 'timeout' ? 'state.offlineBody' : 'state.serverBody'), tone: 'neutral' });
      }
    } finally {
      setBusyId(null);
    }
  };

  if (status === 'guest') return <Redirect href="/compte/connexion" />;

  const list = devices.status === 'loaded' ? devices.data : [];
  const others = list.filter((d) => !d.current);
  const here = list.find((d) => d.current) ?? null;
  // An account opened with a phone code has no password to change, and does not sign in by e-mail.
  const hasPassword = account?.hasPassword !== false;
  const proved = account?.verifiedPhone ?? null;
  const number = proved ? `+216 ${proved.slice(4, 6)} ${proved.slice(6, 9)} ${proved.slice(9)}` : null;
  const canText = settings.status === 'loaded' && settings.data.auth?.phoneCode === true;
  const title = [styles.section, { fontFamily: familyFor('heading', rtl), textAlign: rtl ? ('right' as const) : ('left' as const) }];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: t('security.title') }} />
      <View style={styles.column}>
        {devices.status === 'failed' ? <Failed failure={devices.failure} onRetry={devices.retry} /> : <WhoIsIn here={here} others={devices.status === 'loaded' ? others.length : null} hasPassword={hasPassword} />}

        {others.length ? (
          <View style={styles.block}>
            <Text style={title}>{t('security.devices')}</Text>
            <Group inset={ROW_INSET}>
              {/* An array, not a list in the group's own children: the group puts its line between them. */}
              {[
                ...(here ? [<DeviceRow key={here.id} device={here} busy={false} />] : []),
                ...others.map((d) => <DeviceRow key={d.id} device={d} busy={busyId === d.id} onSignOut={() => void signOutDevice(d.id)} />),
                ...(others.length > 1 ? [<OutRow key="all" label={t('security.signOutOthers')} busy={busyId === 'others'} onPress={() => void signOutDevice()} />] : []),
              ]}
            </Group>
          </View>
        ) : null}

        <View style={styles.block} testID="security-ways">
          <Text style={title}>{t('security.ways')}</Text>
          <Group inset={ROW_INSET}>
            {[
              ...(hasPassword && account?.email ? [<Way key="email" icon="mail" label={t('profile.email')} value={account.email} onPress={() => router.push('/compte/profil')} />] : []),
              ...(hasPassword ? [<Way key="password" icon="lock" label={t('security.password')} value={t('security.change')} hidden onPress={() => ask('password')} testID="security-password" />] : []),
              ...(number || canText ? [<Way key="phone" icon="message-square" label={t('security.bySms')} value={number ? ltr(number) : t('security.phoneAdd')} on={Boolean(number)} onPress={canText ? () => ask('phone') : undefined} testID="security-phone" />] : []),
            ]}
          </Group>
        </View>
      </View>

      <BottomSheet scrolls visible={open === 'password'} onClose={() => setOpen(null)} title={t('security.change')}>
        <PasswordForm
          key={round}
          onLapsed={lapsed}
          onChanged={(n) => {
            setOpen(null);
            feel.done();
            toast({ message: n > 0 ? t('security.changedOthers', { n }) : t('security.changed'), tone: 'success' });
            refresh();
          }}
        />
      </BottomSheet>
      <BottomSheet scrolls visible={open === 'phone'} onClose={() => setOpen(null)} title={t(number ? 'security.phoneChange' : 'security.phoneAdd')}>
        <PhoneForm
          key={round}
          onLapsed={lapsed}
          onLinked={() => {
            setOpen(null);
            feel.done();
            toast({ message: t('security.phoneLinked'), tone: 'success' });
          }}
        />
      </BottomSheet>
    </ScrollView>
  );
}

/** "iPhone 15 Pro · iOS 27.2.1", as the phone said it at sign-in, in its two halves. */
function named(device: SignedInDevice | null, unknown: string): { model: string; system: string } {
  const [model, ...rest] = (device?.device ?? '').split(' · ');
  return { model: model || unknown, system: rest.join(' · ') };
}

/**
 * The answer first: nobody else, or how many others. With the phone in the
 * hand under it, by the name it gave, so that "ce téléphone" is not taken on
 * trust. The tick is there only when it is good news.
 */
function WhoIsIn({ here, others, hasPassword }: { here: SignedInDevice | null; /** Null while the shop is asked. */ others: number | null; /** Otherwise there is none to change. */ hasPassword: boolean }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl, locale } = useI18n();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const alone = others === 0;
  const { model, system } = named(here, t('security.unknownDevice'));
  const come = useSharedValue(0);
  useEffect(() => {
    if (others !== null) come.set(withDelay(180, withSpring(1, Spring.bouncy)));
  }, [others, come]);
  const pop = useAnimatedStyle(() => ({ opacity: Math.min(1, come.get() * 2), transform: [{ scale: come.get() }] }));

  return (
    <View style={[styles.who, row]} testID="signed-in-devices">
      <View style={styles.whoWords}>
        {others === null ? (
          <>
            <Skeleton style={styles.waitTitle} />
            <Skeleton style={styles.waitLine} />
          </>
        ) : (
          <>
            <Text accessibilityRole="header" style={[styles.answer, align, { fontFamily: familyFor('headingStrong', rtl) }]}>
              {alone ? t('security.onlyThis') : t('security.others', { n: others })}
            </Text>
            {here && alone ? (
              <View style={styles.phone}>
                <Text variant="body" tone={C.text} style={[align, { fontFamily: familyFor('bodySemi', rtl) }]}>
                  {ltr(model)}
                </Text>
                <Text variant="hint" style={align}>
                  {[system ? ltr(system) : '', t('security.since', { date: shortDate(here.signedInAt, locale, true) })].filter(Boolean).join(' · ')}
                </Text>
              </View>
            ) : alone ? null : (
              <Text variant="hint" style={align}>
                {t(hasPassword ? 'security.unknownHint' : 'security.unknownOut')}
              </Text>
            )}
          </>
        )}
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <LockedPhoneArt width={ART} />
        {alone ? (
          <Animated.View style={[styles.tick, pop]}>
            <Feather name="check" size={18} color={C.textInverse} />
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

/** One way in, and what the shop holds for it. Without `onPress` there is nothing to change it with here. */
function Way({ icon, label, value, hidden = false, on = false, onPress, testID }: { icon: React.ComponentProps<typeof Feather>['name']; label: string; /** What the shop holds; for a password, what the row does, said to a screen reader and drawn as dots (`hidden`). */ value: string; hidden?: boolean; /** Proved, and working. */ on?: boolean; onPress?: () => void; testID?: string }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${label}, ${value}`}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, row, pressed && styles.pressed]}
      testID={testID}
    >
      <Disc icon={icon} />
      <View style={styles.words}>
        <Text style={[styles.label, align, { fontFamily: familyFor('bodySemi', rtl) }]}>{label}</Text>
        <View style={[styles.value, row]}>
          <Text variant="hint" numberOfLines={1} style={[styles.shrink, align, hidden && [styles.dots, { fontFamily: familyFor('body', false) }]]}>
            {hidden ? '••••••••' : value}
          </Text>
          {on ? <Feather name="check-circle" size={IconSize.small} color={C.success} /> : null}
        </View>
      </View>
      {onPress ? <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={IconSize.large} color={C.textMuted} /> : null}
    </Pressable>
  );
}

function Disc({ icon, children }: { icon: React.ComponentProps<typeof Feather>['name']; children?: ReactNode }) {
  const { C } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.disc}>
      <Feather name={icon} size={IconSize.medium} color={C.text} />
      {children}
    </View>
  );
}

/** A phone signed in to the account: its model, and when it was last there. A browser is known by its system. */
function DeviceRow({ device, busy, onSignOut }: { device: SignedInDevice; busy: boolean; /** Absent for this phone: Compte has "Se déconnecter". */ onSignOut?: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl, locale } = useI18n();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const { model, system } = named(device, t('security.unknownDevice'));
  const web = /web|navigateur|windows|mac ?os/i.test(device.device ?? '');
  return (
    <View style={[styles.row, row]}>
      <Disc icon={web ? 'monitor' : 'smartphone'} />
      <View style={styles.words}>
        <Text style={[styles.label, align, { fontFamily: familyFor('bodySemi', rtl) }]}>{ltr(web && system ? `${model} · ${system}` : model)}</Text>
        <Text variant="hint" tone={device.current ? C.success : C.textMuted} style={align}>
          {device.current ? t('security.thisDevice') : t('security.seen', { date: shortDate(device.lastUsedAt, locale) })}
        </Text>
      </View>
      {onSignOut ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('security.signOutOneA11y', { device: device.device ?? t('security.unknownDevice') })}
          accessibilityState={{ busy }}
          disabled={busy}
          onPress={onSignOut}
          style={({ pressed }) => [styles.out, pressed && styles.outPressed, busy && styles.dim]}
        >
          <Text style={[styles.outText, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('security.signOutOne')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function OutRow({ label, busy, onPress }: { label: string; busy: boolean; onPress: () => void }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ busy }} disabled={busy} onPress={onPress} style={({ pressed }) => [styles.allOut, pressed && styles.pressed, busy && styles.dim]}>
      <Text style={[styles.outText, styles.allOutText, { fontFamily: familyFor('bodySemi', rtl) }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * The number that receives a sign-in code: only one proved with a code ever
 * does, a typed one proves nothing. So it is asked for, then the code.
 */
function PhoneForm({ onLinked, onLapsed }: { onLinked: () => void; onLapsed: (f: ApiFailure) => Promise<boolean> }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl, locale } = useI18n();
  const account = useAccount((s) => s.account);
  const setAccount = useAccount((s) => s.setAccount);
  const [phone, setPhone] = useState(account?.phone ?? '');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<DictKey | null>(null);

  const fail = async (err: unknown) => {
    const f: ApiFailure = err instanceof ApiError ? err.failure : { kind: 'offline' };
    if (await onLapsed(f)) return;
    setError(
      f.kind === 'invalid' && f.field === 'phone'
        ? f.reason === 'taken'
          ? 'security.phoneTaken'
          : f.reason === 'same'
            ? 'security.phoneSame'
            : 'auth.err.phone'
        : f.kind === 'invalid' && f.field === 'code'
          ? f.reason === 'too_many' || f.reason === 'expired'
            ? `auth.err.code.${f.reason}`
            : 'auth.err.code.wrong'
          : f.kind === 'rateLimited'
            ? 'auth.err.rateLimited'
            : f.kind === 'offline' || f.kind === 'timeout'
              ? 'state.offlineBody'
              : 'state.serverBody',
    );
  };

  const send = async () => {
    const token = accountToken();
    const digits = tunisianDigits(phone);
    if (!token) return;
    if (!digits) return setError('auth.err.phone');
    setError(null);
    setBusy(true);
    try {
      await accountApi.sendLinkCode(token, digits, locale);
      setSent(true);
      setCode('');
    } catch (err) {
      await fail(err);
    } finally {
      setBusy(false);
    }
  };

  const link = async () => {
    const token = accountToken();
    const digits = tunisianDigits(phone);
    if (!token || !digits || code.length !== 6) return;
    setError(null);
    setBusy(true);
    try {
      const { account: next } = await accountApi.linkPhone(token, digits, code);
      setAccount(next);
      onLinked();
    } catch (err) {
      await fail(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.form}>
      <FormField
        label={t('auth.phoneNumber')}
        value={phone}
        onChangeText={(v) => {
          setPhone(v);
          setSent(false);
        }}
        keyboardType="phone-pad"
        prefix="+216"
        placeholder="22 334 455"
        maxLength={30}
        ltr
      />
      {sent ? (
        <FormField
          label={t('auth.code')}
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          autoFocus
          maxLength={6}
          ltr
          onSubmitEditing={() => void link()}
        />
      ) : null}
      {error ? (
        <Text variant="hint" tone={C.danger} accessibilityLiveRegion="assertive" style={{ textAlign: rtl ? 'right' : 'left' }}>
          {t(error)}
        </Text>
      ) : null}
      {sent ? (
        <Button label={t('auth.verify')} onPress={() => void link()} loading={busy} disabled={code.length !== 6} />
      ) : (
        <Button label={t('auth.sendCode')} icon="message-square" onPress={() => void send()} loading={busy} />
      )}
    </View>
  );
}

/** The current one, and the next: read back with the eye rather than typed a second time. */
function PasswordForm({ onChanged, onLapsed }: { onChanged: (signedOut: number) => void; onLapsed: (f: ApiFailure) => Promise<boolean> }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<'current' | 'next', DictKey>>>({});
  const [error, setError] = useState<DictKey | null>(null);
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };

  const submit = async () => {
    setError(null);
    const problems: typeof errors = {};
    if (!current) problems.current = 'auth.err.wrongPassword';
    if (next.length < PASSWORD_MIN) problems.next = 'auth.err.password';
    else if (next === current) problems.next = 'security.err.same';
    setErrors(problems);
    if (Object.keys(problems).length) return;

    const token = accountToken();
    if (!token) return;
    setBusy(true);
    try {
      const { signedOut } = await accountApi.changePassword(token, current, next);
      onChanged(signedOut);
    } catch (err) {
      const failure: ApiFailure = err instanceof ApiError ? err.failure : { kind: 'offline' };
      if (await onLapsed(failure)) return;
      if (failure.kind === 'invalid' && failure.field === 'current') setErrors({ current: 'auth.err.wrongPassword' });
      else if (failure.kind === 'invalid' && failure.field === 'next') setErrors({ next: passwordProblem(failure.reason) });
      else setError(failure.kind === 'rateLimited' ? 'auth.err.rateLimited' : failure.kind === 'offline' || failure.kind === 'timeout' ? 'state.offlineBody' : 'state.serverBody');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.form} testID="change-password">
      <Text variant="hint" style={align}>
        {t('security.passwordWhy')}
      </Text>
      <FormField label={t('security.current')} value={current} onChangeText={setCurrent} error={errors.current ? t(errors.current) : null} secret autoCapitalize="none" autoCorrect={false} autoComplete="current-password" textContentType="password" maxLength={72} ltr />
      <FormField
        label={t('security.next')}
        hint={t('auth.passwordHint')}
        value={next}
        onChangeText={setNext}
        error={errors.next ? t(errors.next) : null}
        secret
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        maxLength={72}
        ltr
        onSubmitEditing={() => void submit()}
      />
      {error ? (
        <Text variant="hint" tone={C.danger} accessibilityLiveRegion="assertive" style={align}>
          {t(error)}
        </Text>
      ) : null}
      <Button label={t('security.save')} onPress={() => void submit()} loading={busy} disabled={!current || !next} />
    </View>
  );
}

const ART = 116;
const DISC = 40;
const ROW_INSET = Spacing.three + DISC + 12;

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
  scroll: { paddingBottom: Spacing.six },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: Spacing.four },
  block: { gap: 12 },
  section: { fontSize: 19, lineHeight: 25, color: C.text },

  who: { alignItems: 'center', gap: Spacing.two, minHeight: 156, paddingVertical: Spacing.three, paddingHorizontal: 20, borderRadius: Radius.sheet, backgroundColor: C.card, ...Elevation.resting },
  whoWords: { flex: 1, minWidth: 0, gap: 10 },
  answer: { fontSize: 21, lineHeight: 27, letterSpacing: -0.3, color: C.text },
  phone: { gap: 1 },
  tick: { position: 'absolute', right: 8, bottom: 6, width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: C.card, backgroundColor: C.successFill, alignItems: 'center', justifyContent: 'center' },
  waitTitle: { width: '90%', height: 24, borderRadius: 8 },
  waitLine: { width: '60%', height: 14, borderRadius: 6 },

  row: { alignItems: 'center', gap: 12, minHeight: 68, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  pressed: { backgroundColor: C.surface },
  disc: { width: DISC, height: DISC, borderRadius: DISC / 2, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, minWidth: 0, gap: 1 },
  label: { fontSize: 15, lineHeight: 20, color: C.text },
  value: { alignItems: 'center', gap: 5 },
  shrink: { flexShrink: 1 },
  dots: { fontSize: 19, letterSpacing: 1.5 },
  out: { minHeight: Tap.min, justifyContent: 'center', paddingHorizontal: 14, borderRadius: Radius.pill, backgroundColor: C.surface },
  outPressed: { backgroundColor: C.surfacePressed },
  outText: { fontSize: 13, lineHeight: 18, color: C.danger },
  allOut: { minHeight: Tap.primary + Spacing.one, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.three },
  allOutText: { fontSize: 15, lineHeight: 20, textAlign: 'center' },
  dim: { opacity: 0.5 },
  form: { paddingTop: Spacing.two, gap: Spacing.three },
}));
