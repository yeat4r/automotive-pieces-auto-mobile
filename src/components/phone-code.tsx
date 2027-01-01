import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeInLeft, FadeInRight, ReduceMotion } from 'react-native-reanimated';

import { ApiError, type ApiFailure } from '@/api/client';
import { Button } from '@/components/ui/button';
import { CODE, CodeField, useCode } from '@/components/ui/code-field';
import { FormField } from '@/components/ui/form-field';
import { PageTitle } from '@/components/ui/page-title';
import { Text } from '@/components/ui/text';
import { TextLink } from '@/components/ui/text-link';
import { Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { phoneAsTyped, tunisianDigits } from '@/lib/checkout';
import { Ease } from '@/lib/motion';

const RESEND_AFTER_S = 60;

/** What went wrong, and under which field it is said; `null` is under both. */
export type CodeProblem = { field: 'phone' | 'code' | null; key: DictKey };

/** What the shop's refusal means, wherever a number or a code is asked for. */
export function codeProblem(f: ApiFailure): CodeProblem {
  if (f.kind === 'invalid' && f.field === 'phone') return { field: 'phone', key: f.reason === 'taken' ? 'security.phoneTaken' : f.reason === 'same' ? 'security.phoneSame' : 'auth.err.phone' };
  if (f.kind === 'invalid' && f.field === 'code') return { field: 'code', key: f.reason === 'too_many' || f.reason === 'expired' ? `auth.err.code.${f.reason}` : 'auth.err.code.wrong' };
  return { field: null, key: f.kind === 'rateLimited' ? 'auth.err.rateLimited' : f.kind === 'offline' || f.kind === 'timeout' ? 'state.offlineBody' : 'state.serverBody' };
}

export const failureOf = (err: unknown): ApiFailure => (err instanceof ApiError ? err.failure : { kind: 'offline' });

/**
 * A number, and the code sent to it: for signing in, for confirming an
 * order, for changing the number of an account. One after the other in the
 * same place, and the sixth figure is the button: nothing to press once the
 * phone has filled the code in from the message by itself.
 *
 * Every refusal is said plainly (a wrong code, an expired one, one tried too
 * often) and the number typed is kept through all of it.
 */
export function PhoneCode<R>({
  start = '',
  atOnce = false,
  send,
  check,
  meanwhile,
  onRight,
  page,
}: {
  start?: string;
  /** The number is known, and the code goes out as this opens (the checkout). */
  atOnce?: boolean;
  send: (digits: string) => Promise<unknown>;
  /** Asks the shop. `yes` is for the moment it agrees, when there is more to do before the answer is whole: the boxes turn green meanwhile. */
  check: (digits: string, code: string, yes: () => Promise<void>) => Promise<R>;
  /** Dealt with elsewhere (the session has ended): nothing more to say here. */
  meanwhile?: (f: ApiFailure) => Promise<boolean>;
  onRight: (result: R) => void;
  /** Alone on its page: with its own title, and what goes under it. */
  page?: { why: string; foot?: ReactNode };
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const [step, setStep] = useState<'number' | 'code'>(atOnce ? 'code' : 'number');
  // Which way the last step was taken; on arrival it has not been, and nothing slides.
  const [went, setWent] = useState<'on' | 'back' | null>(null);
  const [phone, setPhone] = useState(() => phoneAsTyped(start, ''));
  const [sending, setSending] = useState(atOnce);
  const [wait, setWait] = useState(0);
  // A code has gone out: from then on a resend that fails is said here, and the first may still come.
  const [out, setOut] = useState(false);
  const [problem, setProblem] = useState<CodeProblem | null>(null);
  const entry = useCode();
  const digits = tunisianDigits(phone);
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };

  // Left while the shop was being asked: the answer is for nobody.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const toNumber = (why: CodeProblem | null) => {
    setWent('back');
    setStep('number');
    setProblem(why);
    entry.type('');
  };

  const sendCode = async () => {
    setProblem(null);
    if (!digits) return toNumber({ field: 'phone', key: 'auth.err.phone' });
    setSending(true);
    try {
      await send(digits);
      entry.type('');
      if (step === 'number') setWent('on');
      setStep('code');
      setOut(true);
      setWait(RESEND_AFTER_S);
    } catch (err) {
      const f = failureOf(err);
      if (await meanwhile?.(f)) return;
      const why = codeProblem(f);
      // Nothing has gone out yet, or the number is the trouble: back to it.
      if (why.field === 'phone' || !out) toNumber(why);
      else setProblem(why);
    } finally {
      setSending(false);
    }
  };

  const sent = useRef(false);
  useEffect(() => {
    if (!atOnce || sent.current) return;
    sent.current = true;
    void sendCode();
    // Once, as it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const verify = async (code: string) => {
    if (!digits || code.length !== CODE || entry.state === 'checking') return;
    setProblem(null);
    entry.checking();
    let seen: Promise<void> | null = null;
    const yes = () => (seen ??= entry.right());
    try {
      const result = await check(digits, code, yes);
      await yes();
      if (here.current) onRight(result);
    } catch (err) {
      const f = failureOf(err);
      if (await meanwhile?.(f)) return;
      const why = codeProblem(f);
      if (why.field === 'phone') return toNumber(why);
      if (why.field === 'code') entry.wrong(code);
      else entry.kept();
      setProblem(why);
    }
  };

  const where = t(sending ? 'auth.codeGoing' : 'auth.codeSentTo', { phone: phoneAsTyped(digits ?? phone, '') });
  const said = (field: 'phone' | 'code') => (problem?.field === field ? t(problem.key) : null);
  // Could not be asked, with the code still in the boxes: that one has to be sent again by hand.
  const again = step === 'code' && problem?.field === null && entry.code.length === CODE && entry.state === 'typing';

  return (
    <Animated.View key={step} entering={went ? ((went === 'on') === rtl ? FadeInLeft : FadeInRight).duration(420).easing(Ease.settle).reduceMotion(ReduceMotion.System) : undefined} style={styles.root}>
      {step === 'number' ? (
        <>
          {page ? <PageTitle title={t('auth.numberTitle')} under={page.why} /> : null}
          <FormField
            label={t('auth.phoneNumber')}
            large={Boolean(page)}
            value={phone}
            onChangeText={(v) => setPhone(phoneAsTyped(v, phone))}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            prefix="+216"
            placeholder="22 334 455"
            maxLength={30}
            ltr
            error={said('phone')}
            onSubmitEditing={() => void sendCode()}
            testID="phone-number"
          />
        </>
      ) : (
        <>
          {page ? (
            <PageTitle title={t('auth.codeTitle')} under={where} />
          ) : (
            <Text variant="body" style={align}>
              {where}
            </Text>
          )}
          <CodeField label={t('auth.code')} entry={entry} error={said('code')} autoFocus onFull={(code) => void verify(code)} testID="phone-code" />
        </>
      )}

      {problem && problem.field === null ? (
        <Text variant="hint" tone={C.danger} accessibilityLiveRegion="assertive" style={align}>
          {t(problem.key)}
        </Text>
      ) : null}

      {step === 'number' ? (
        <>
          <Button label={t('auth.sendCode')} icon="message-square" onPress={() => void sendCode()} loading={sending} testID="phone-send" />
          {page?.foot}
        </>
      ) : (
        <>
          {again ? <Button label={t('state.retry')} onPress={() => void verify(entry.code)} /> : null}
          <View style={[styles.links, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <TextLink label={t('auth.changeNumber')} onPress={() => toNumber(null)} disabled={entry.state === 'checking' || entry.state === 'right'} style={styles.edge} testID="phone-change" />
            <TextLink label={wait > 0 ? t('auth.resendIn', { s: wait }) : t('auth.resend')} disabled={wait > 0 || sending || entry.state === 'checking' || entry.state === 'right'} onPress={() => void sendCode()} style={styles.edge} testID="phone-resend" />
          </View>
        </>
      )}
    </Animated.View>
  );
}

const useStyles = themed(() => ({
  root: { gap: Spacing.three },
  links: { justifyContent: 'space-between', flexWrap: 'wrap', marginTop: -Spacing.two },
  // Its words start and end where the boxes do; the finger has the rest.
  edge: { paddingHorizontal: 0 },
}));
