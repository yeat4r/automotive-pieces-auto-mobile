import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { accountApi } from '@/api/account';
import { codeProblem, failureOf, PhoneCode } from '@/components/phone-code';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { PageTitle } from '@/components/ui/page-title';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { isEmail } from '@/lib/account';
import { Move, stepIn } from '@/lib/motion';
import { useAccount } from '@/store/account';

/**
 * Sign in with a code by SMS — no password to remember, which is how most
 * customers here would rather do it.
 *
 * The number, the code (components/phone-code) and, only for a number that
 * has no account yet, a name; the e-mail is optional.
 *
 * Only shown when the shop can send texts (settings `auth.phoneCode`).
 */
export function PhoneSignIn({
  onDone,
  preset,
  page,
}: {
  onDone: () => void;
  /**
   * From the checkout: the number, name and e-mail the delivery step already
   * holds. The code goes out at once, and a number with no account is opened
   * in that name without asking for it again.
   */
  preset?: { phone: string; name: string; email: string };
  /** On its own page: what an account is for, and the other way in. */
  page?: { why: string; foot?: ReactNode };
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl, locale } = useI18n();
  const signInWithCode = useAccount((s) => s.signInWithCode);
  const signUpWithTicket = useAccount((s) => s.signUpWithTicket);

  // The proof that the number is theirs, for one that has no account yet.
  const [ticket, setTicket] = useState<string | null>(null);
  const [number, setNumber] = useState(preset?.phone ?? '');
  const [name, setName] = useState(preset?.name ?? '');
  const [email, setEmail] = useState(preset?.email ?? '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ field: 'name' | 'email' | null; key: DictKey } | null>(null);
  // Said over the number, when the proof ran out and it starts again.
  const [lost, setLost] = useState<DictKey | null>(null);
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };

  // From the checkout the code is for the order, whose own moment comes next.
  const quiet = Boolean(preset);
  const known = quiet && name.trim().length >= 2 && (!email.trim() || isEmail(email));

  const create = async () => {
    setProblem(null);
    if (name.trim().length < 2) return setProblem({ field: 'name', key: 'checkout.err.customerName' });
    if (email.trim() && !isEmail(email)) return setProblem({ field: 'email', key: 'checkout.err.email' });
    if (!ticket) return;
    setBusy(true);
    try {
      await signUpWithTicket(ticket, name, email, { quiet });
      onDone();
    } catch (err) {
      const f = failureOf(err);
      if (f.kind === 'invalid' && f.field === 'email') setProblem({ field: 'email', key: f.reason === 'taken' ? 'auth.err.emailTakenPhone' : 'checkout.err.email' });
      else if (f.kind === 'invalid' && f.field === 'name') setProblem({ field: 'name', key: 'checkout.err.customerName' });
      else if (f.kind === 'invalid' && (f.field === 'ticket' || f.field === 'phone')) {
        // The proof ran out (or the number was taken meanwhile): start again from the number.
        setLost(f.field === 'phone' ? 'auth.err.phoneTaken' : 'auth.err.ticket');
        setTicket(null);
      } else setProblem({ field: null, key: codeProblem(f).key });
      setBusy(false);
    }
  };

  return (
    <View>
      {ticket ? (
        <Animated.View key="name" entering={stepIn('on', rtl)} exiting={Move.goes} style={styles.root}>
          <PageTitle title={t('auth.newTitle')} under={t('auth.newLead')} />
          <FormField
            label={t('auth.name')}
            value={name}
            onChangeText={setName}
            autoFocus
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            maxLength={80}
            error={problem?.field === 'name' ? t(problem.key) : null}
          />
          <FormField
            label={t('auth.emailOptional')}
            hint={t('checkout.emailWhy')}
            placeholder="nom@exemple.tn"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            maxLength={200}
            ltr
            error={problem?.field === 'email' ? t(problem.key) : null}
          />
          {problem && !problem.field ? (
            <Text variant="hint" tone={C.danger} accessibilityLiveRegion="assertive" style={align}>
              {t(problem.key)}
            </Text>
          ) : null}
          <Button label={t('auth.createWithPhone')} onPress={() => void create()} loading={busy} />
        </Animated.View>
      ) : (
        <Animated.View key="phone" exiting={Move.goes} style={styles.root}>
          {lost ? (
            <Text variant="hint" tone={C.danger} accessibilityLiveRegion="assertive" style={align}>
              {t(lost)}
            </Text>
          ) : null}
          <PhoneCode
            start={number}
            atOnce={Boolean(preset) && !lost}
            page={page}
            send={(digits) => {
              setLost(null);
              setNumber(digits);
              return accountApi.sendCode(digits, locale);
            }}
            check={async (digits, code, yes) => {
              const result = await signInWithCode(digits, code, { yes, quiet });
              // The checkout already has the name: open the account in it. An
              // e-mail already taken, a name refused: the name step, filled in,
              // says which — the code is spent, the ticket is not.
              if (result && known) {
                void yes();
                const opened = await signUpWithTicket(result.ticket, name, email, { quiet }).then(
                  () => true,
                  () => false,
                );
                if (opened) return null;
              }
              return result;
            }}
            onRight={(result) => (result ? setTicket(result.ticket) : onDone())}
          />
        </Animated.View>
      )}
    </View>
  );
}

const useStyles = themed(() => ({
  root: { gap: Spacing.three },
}));
