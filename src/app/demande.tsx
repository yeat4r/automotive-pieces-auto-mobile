import { Feather } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Switch, View, type TextInputInstance } from 'react-native';
import Animated from 'react-native-reanimated';

import { questionsApi } from '@/api/questions';
import { Arrive, useMoment } from '@/components/arrive';
import { AskAbout, AskComposer } from '@/components/ui/ask-composer';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { PartImage } from '@/components/ui/part-image';
import { Pill } from '@/components/ui/pill';
import { QuestionThread } from '@/components/ui/question-thread';
import { Rail } from '@/components/ui/rail';
import { whatsappUrl } from '@/components/ui/shop-contact';
import { BAR_CORNER, StickyBar } from '@/components/ui/sticky-bar';
import { Text } from '@/components/ui/text';
import { Thumbs } from '@/components/ui/thumbs';
import { Tick } from '@/components/ui/tick';
import { Brand, familyFor, IconSize, MaxContentWidth, Spacing, studio, Tap } from '@/constants/theme';
import { useKeyboardUp } from '@/hooks/use-keyboard-up';
import { themed, useTheme } from '@/hooks/use-theme';
import { useShopSettings } from '@/hooks/use-shop-settings';
import { hoursIn } from '@/i18n/data-locale';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { LogoMark } from '@/illustrations/logo';
import { shortCarName } from '@/lib/car-name';
import { phoneText, tunisianDigits } from '@/lib/checkout';
import { ltr } from '@/lib/format';
import { feel } from '@/lib/haptics';
import { Move } from '@/lib/motion';
import { appendPhoto, pickPhoto, type PickedPhoto } from '@/lib/photo';
import { HELD } from '@/lib/text-size';
import { track } from '@/services/analytics';
import { pushAvailable, pushToken } from '@/services/notifications';
import { accountToken, useAccount } from '@/store/account';
import { useCheckout } from '@/store/checkout';
import { useGarage, vehicleLabel } from '@/store/garage';
import { useOrders } from '@/store/orders';
import { useQuestions } from '@/store/questions';

const MAX = 3;

/** Openings for whoever does not know how to begin: a tap writes it, and it can be changed before it leaves. */
const TRIES = {
  order: ['where', 'address', 'wrong'],
  part: ['fits', 'when', 'other'],
  any: ['part', 'delivery', 'return'],
} as const;

/**
 * "Demander à la boutique" — the one way to reach the shop that never
 * depends on it having published a phone or WhatsApp number.
 *
 * It is a message, and looks like one: a card with what it is about, the
 * words, the photos and the car (ui/ask-composer); who is asking, on a line;
 * and what sends it, under the thumb. It had two loud buttons at its two
 * ends and a box for each thing between them.
 *
 * It lands in the shop's inbox (POST /api/v1/questions) and the shop answers
 * in writing — shown in "Mes questions", and on the order's page for an
 * order — or calls back. What the customer is told is exactly that: the
 * shop's own hours when it gives them, and no response time it never gave.
 *
 * `?order=` from an order's page: the order's own token goes with it, so the
 * shop sees the real order and the answer comes back to that page. There,
 * the message is the only way: the owner wants an order's questions kept
 * with the order. Elsewhere WhatsApp stands beside it, where the shop has a
 * number, and takes along what was already written.
 * `?sku=` from a part, with its name and picture; `?photo=1` from "Envoyer
 * une photo" (the old photo request, /demande-photo, now opens this).
 */
export default function AskScreen() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl, locale } = useI18n();
  const router = useRouter();
  const params = useLocalSearchParams<{ sku?: string; name?: string; family?: string; image?: string; order?: string; photo?: string; q?: string; text?: string }>();
  const sku = params.sku?.trim() || undefined;
  const orderRef = params.order?.trim().toUpperCase() || undefined;
  const photoFirst = params.photo === '1';
  // About a car that is not in the list: the one in the garage has nothing to do with it.
  const other = Boolean(params.text);
  const driven = useGarage((s) => s.active);
  const active = other ? null : driven;
  const vehicles = useGarage((s) => s.vehicles);
  const order = useOrders((s) => (orderRef ? s.orders.find((o) => o.ref === orderRef) : undefined));
  const account = useAccount((s) => (s.status === 'signedIn' ? s.account : null));
  const saved = useCheckout((s) => s.details);
  const settings = useShopSettings();
  const contact = settings.status === 'loaded' ? settings.data.contact : null;
  const whatsapp = orderRef ? null : (contact?.whatsapp ?? null);
  const hours = contact?.hours ? hoursIn(contact.hours, locale) : null;

  // From a search that found nothing: the words they typed, already written. From elsewhere, the message as it was begun there.
  const [body, setBody] = useState(() => (params.text ? params.text.slice(0, 300) : params.q?.trim() ? t('search.lookingFor', { q: params.q.trim().slice(0, 80) }) : ''));
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [name, setName] = useState(account?.name ?? saved.customerName);
  const [phone, setPhone] = useState(account?.phone ?? saved.phone);
  const [notify, setNotify] = useState(pushAvailable);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  // Signed in with a name and a number: said in one line, not asked again.
  const [editWho, setEditWho] = useState(false);
  const [sent, setSent] = useState<{ order: string | null; at: string } | null>(null);
  const input = useRef<TextInputInstance>(null);
  const headerHeight = useHeaderHeight();
  const typing = useKeyboardUp();

  const car = vehicleLabel(active);
  const nameBad = name.trim().length < 2;
  const phoneBad = !tunisianDigits(phone);
  const nothing = body.trim().length < 3 && photos.length === 0;
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const tries = orderRef ? TRIES.order : sku ? TRIES.part : TRIES.any;

  const whatsappText = [
    body.trim() || t('help.message'),
    car ? t('help.messageVehicle', { vehicle: car }) : null,
    sku ? t('expert.forPart', { sku }) : null,
  ]
    .filter(Boolean)
    .join('\n');
  const openWhatsapp = () => {
    track('whatsapp_opened', { from: 'ask', vehicle: Boolean(car) });
    void Linking.openURL(whatsappUrl(whatsapp!, whatsappText)).catch(() => undefined);
  };

  async function add(from: 'camera' | 'library') {
    setError(null);
    try {
      const photo = await pickPhoto(from);
      if (photo) setPhotos((p) => [...p, photo].slice(0, MAX));
    } catch {
      setError(t('ask.photoFailed'));
    }
  }

  async function submit() {
    setTouched(true);
    setError(null);
    if (nothing) {
      input.current?.focus();
      return setError(t('ask.needSomething'));
    }
    if (nameBad || phoneBad) return;
    setBusy(true);
    try {
      const form = new FormData();
      for (const p of photos) await appendPhoto(form, 'photos', p);
      form.append('name', name.trim());
      form.append('phone', tunisianDigits(phone)!);
      if (body.trim()) form.append('body', body.trim());
      if (car) form.append('vehicle', car);
      if (sku) form.append('productSku', sku);
      if (orderRef) {
        form.append('orderRef', orderRef);
        const own = await useOrders.getState().ownToken(orderRef);
        if (own) form.append('orderToken', own);
      }
      // Asked here, where it means something: "tell me when they answer".
      const push = notify && pushAvailable ? await pushToken({ ask: true }).catch(() => null) : null;
      if (push) {
        form.append('pushToken', push);
        form.append('locale', locale);
      }
      const session = accountToken();
      const result = await questionsApi.ask(form, session);
      await useQuestions.getState().remember(
        {
          id: result.id,
          excerpt: body.trim().slice(0, 140) || t('questions.photos', { n: photos.length }),
          createdAt: new Date().toISOString(),
          orderRef: result.order,
          productSku: sku ?? null,
          answeredAt: null,
          fromAccount: Boolean(session),
        },
        result.token,
      );
      track('expert_request', { photos: photos.length, vehicle: Boolean(car), product: Boolean(sku), order: Boolean(result.order), text: Boolean(body.trim()) });
      if (sku && car) track('fitment_question_sent', { sku, channel: 'in_app' });
      // Remember who they are for next time, as the checkout does.
      useCheckout.getState().update({ customerName: name.trim(), phone: phone.trim() });
      feel.done();
      setSent({ order: result.order, at: new Date().toISOString() });
    } catch {
      setError(t('ask.failed'));
    } finally {
      setBusy(false);
    }
  }

  const write = (text: string) => {
    setError(null);
    setBody(text);
  };

  const about = orderRef ? (
    <AskAbout
      picture={<Thumbs families={order?.lead?.families ?? []} size={44} />}
      title={t('questions.order', { ref: orderRef })}
      line={order ? (order.itemCount > 1 || !order.lead ? t('done.items', { n: order.itemCount }) : order.lead.name) : null}
    />
  ) : sku ? (
    <AskAbout
      picture={
        <View style={styles.part}>
          {params.family ? <PartImage slug={params.family} imageUrl={params.image ?? null} size={38} /> : <Feather name="tag" size={IconSize.medium} color={C.textMuted} />}
        </View>
      }
      title={params.name ?? t('questions.part', { sku })}
      line={params.name ? t('product.ref', { sku }) : null}
    />
  ) : null;

  const title = () => (
    <View style={Platform.OS === 'web' ? undefined : styles.titleMiddle}>
      <Text numberOfLines={1} maxFontSizeMultiplier={HELD} accessibilityRole="header" style={[styles.title, align, { fontFamily: familyFor('heading', rtl) }]}>
        {t('ask.title')}
      </Text>
      {hours ? (
        <Text variant="hint" numberOfLines={1} maxFontSizeMultiplier={HELD} style={align}>
          {hours}
        </Text>
      ) : null}
    </View>
  );

  const known = account && !editWho && !nameBad && !phoneBad;
  // One gold button at a time: until there is a picture, it is the one that takes it.
  const first = photoFirst && photos.length === 0;
  return (
    <View style={styles.root}>
      <Stack.Screen options={{ title: t('ask.title'), headerTitle: title }} />
      {sent ? (
        <Sent
          key="sent"
          phone={ltr(phoneText(phone))}
          order={sent.order}
          about={about}
          question={{ body: body.trim(), createdAt: sent.at, photoCount: photos.length, reply: null, repliedAt: null, handled: false }}
        />
      ) : (
        <Animated.View key="form" exiting={Move.goes} style={styles.whole}>
          {/* On both phones: where Android has already made the page shorter, there is nothing left to add. */}
          <KeyboardAvoidingView style={styles.whole} behavior="padding" keyboardVerticalOffset={headerHeight}>
            <ScrollView keyboardDismissMode="on-drag" contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
              <View style={styles.column}>
                <AskComposer
                  about={about}
                  value={body}
                  onChange={write}
                  input={input}
                  photos={photos}
                  most={MAX}
                  onPhoto={(from) => void add(from)}
                  onRemove={(i) => setPhotos((all) => all.filter((_, j) => j !== i))}
                  photoFirst={photoFirst}
                  car={other ? undefined : active ? { make: active.makeName, slug: active.makeSlug, name: shortCarName(active, vehicles) } : null}
                  onCar={() => router.push('/garage/ajouter')}
                  wrong={touched && nothing}
                />

                {!photoFirst && !body.trim() ? (
                  <Animated.View exiting={Move.goes}>
                    <Rail style={styles.bleed} contentContainerStyle={[styles.tries, row]} keyboardShouldPersistTaps="handled" testID="ask-tries">
                      {tries.map((id) => (
                        <Pill
                          key={id}
                          label={t(`ask.try.${id}` as DictKey)}
                          onPress={() => {
                            feel.tick();
                            write(t(`ask.try.${id}.body` as DictKey));
                            input.current?.focus();
                          }}
                        />
                      ))}
                    </Rail>
                  </Animated.View>
                ) : null}

                <Animated.View layout={Move.glides} style={known ? undefined : styles.fields}>
                  {known ? (
                    <View style={[row, styles.who]} testID="ask-who">
                      <View style={styles.avatar}>
                        <Text maxFontSizeMultiplier={1} style={[styles.initials, { fontFamily: familyFor('headingStrong', false) }]}>
                          {name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('')}
                        </Text>
                      </View>
                      <View style={styles.flex}>
                        <Text style={[styles.whoName, { fontFamily: familyFor('bodySemi', rtl) }, align]} numberOfLines={1}>
                          {name.trim()}
                        </Text>
                        <Text variant="hint" style={align}>
                          {ltr(phoneText(phone))}
                        </Text>
                      </View>
                      <Pressable accessibilityRole="button" accessibilityLabel={`${t('common.edit')} ${t('expert.name')}`} onPress={() => setEditWho(true)} style={styles.inlineLink}>
                        <Text variant="body" tone={C.text} style={styles.link}>
                          {t('common.edit')}
                        </Text>
                      </Pressable>
                    </View>
                  ) : (
                    <>
                      <FormField
                        label={t('expert.name')}
                        value={name}
                        onChangeText={setName}
                        autoComplete="name"
                        error={touched && nameBad ? t('checkout.err.customerName') : null}
                      />
                      <FormField
                        label={t('expert.phone')}
                        value={phone}
                        onChangeText={setPhone}
                        keyboardType="phone-pad"
                        prefix="+216"
                        ltr
                        placeholder="22 334 455"
                        error={touched && phoneBad ? t('checkout.err.phone') : null}
                      />
                    </>
                  )}
                  {pushAvailable ? (
                    <View style={[row, styles.notify]}>
                      <Text variant="body" tone={C.text} style={[styles.flex, align]}>
                        {t('ask.notify')}
                      </Text>
                      <Switch value={notify} onValueChange={setNotify} trackColor={{ true: C.switchOn, false: C.switchOff }} thumbColor={Brand.white} ios_backgroundColor={C.switchOff} accessibilityLabel={t('ask.notify')} />
                    </View>
                  ) : null}
                </Animated.View>
              </View>
            </ScrollView>

            <StickyBar style={typing ? styles.barUp : undefined}>
              {error ? (
                <Text variant="hint" tone={C.danger} accessibilityLiveRegion="polite" style={align}>
                  {error}
                </Text>
              ) : null}
              <View style={[row, styles.send]}>
                {whatsapp ? <Button label="WhatsApp" accessibilityLabel={t('help.whatsapp')} variant="secondary" mark="whatsapp" onPress={openWhatsapp} style={styles.flex} testID="ask-whatsapp" /> : null}
                <Button label={t(whatsapp ? 'ask.sendShort' : 'ask.send')} accessibilityLabel={t('ask.send')} variant={first ? 'secondary' : 'primary'} icon="send" loading={busy} onPress={() => void submit()} style={styles.flex} testID="ask-send" />
              </View>
            </StickyBar>
          </KeyboardAvoidingView>
        </Animated.View>
      )}
    </View>
  );
}

/**
 * It has left. The message as "Mes questions" will show it, still without an
 * answer, under the shop's mark with the tick on it: what was said, and
 * where the answer comes.
 */
function Sent({ phone, order, about, question }: { phone: string; order: string | null; about: ReactNode; question: React.ComponentProps<typeof QuestionThread>['q'] }) {
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const body = question.body || t('questions.photos', { n: question.photoCount });
  const come = useMoment();
  return (
    <View style={styles.whole}>
      <ScrollView contentContainerStyle={styles.sentScroll}>
        <View style={styles.sentHead}>
          <Animated.View entering={Move.pops} style={styles.shop}>
            <LogoMark size={40} />
            <Tick size={30} after={240} style={[styles.tick, rtl ? { left: -5 } : { right: -5 }]} />
          </Animated.View>
          <Arrive by={come} order={0.4} rise={14}>
            <Text accessibilityRole="header" style={[styles.sentTitle, { fontFamily: familyFor('headingStrong', rtl) }]}>
              {t('ask.sentTitle')}
            </Text>
          </Arrive>
          <Arrive by={come} order={0.9} rise={14}>
            <Text variant="body" style={styles.sentBody}>
              {order ? t('ask.sentOrder', { ref: order }) : t('ask.sentBody', { phone })}
            </Text>
          </Arrive>
        </View>
        <Arrive by={come} order={1.5} style={styles.sentCard}>
          {about}
          <View style={styles.sentThread}>
            <QuestionThread q={{ ...question, body, photoCount: question.body ? question.photoCount : 0 }} />
          </View>
        </Arrive>
      </ScrollView>
      <Arrive by={come} order={2.2} style={styles.sentBar}>
        <StickyBar style={styles.sentBarIn}>
          {order ? (
            <Button label={t('ask.backToOrder')} onPress={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/suivi/[ref]', params: { ref: order } }))} />
          ) : (
            <Button label={t('ask.seeQuestions')} onPress={() => router.replace('/compte/questions')} />
          )}
          <Button label={t('expert.done')} variant="secondary" onPress={() => router.dismissTo('/')} />
        </StickyBar>
      </Arrive>
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
  whole: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: BAR_CORNER + Spacing.three },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three, paddingTop: Spacing.two, gap: Spacing.three },
  flex: { flex: 1, minWidth: 0 },
  titleMiddle: { alignItems: 'center' },
  title: { fontSize: 17, lineHeight: 22, color: C.text },
  part: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', ...studio(C) },
  bleed: { marginHorizontal: -Spacing.three },
  tries: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.half },
  fields: { gap: Spacing.three },
  who: { alignItems: 'center', gap: 12, minHeight: Tap.min, paddingHorizontal: Spacing.one },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: C.avatar },
  initials: { fontSize: 14, lineHeight: 18, color: Brand.white },
  whoName: { fontSize: 15, lineHeight: 20, color: C.text },
  inlineLink: { minHeight: Tap.min, justifyContent: 'center' },
  link: { textDecorationLine: 'underline' },
  notify: { alignItems: 'center', gap: Spacing.three, minHeight: Tap.min, paddingHorizontal: Spacing.one },
  send: { gap: Spacing.two },
  // Over the keyboard there is no swipe bar to keep clear of.
  barUp: { paddingBottom: Spacing.three },
  // What the bar covers is covered by what moves it: a finger reaches nothing outside of that on Android.
  sentBar: { marginTop: -BAR_CORNER },
  sentBarIn: { marginTop: 0 },
  sentScroll: { flexGrow: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three, paddingTop: Spacing.four, paddingBottom: BAR_CORNER + Spacing.three, gap: Spacing.four },
  sentHead: { alignItems: 'center', gap: Spacing.two },
  shop: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: C.slab, marginBottom: Spacing.two },
  tick: { bottom: -3, borderColor: C.background },
  sentTitle: { fontSize: 24, lineHeight: 30, color: C.text, textAlign: 'center' },
  sentBody: { maxWidth: 310, textAlign: 'center', color: C.textMuted },
  sentCard: { padding: 12, gap: Spacing.two, borderRadius: 24, backgroundColor: C.card, ...Elevation.resting },
  sentThread: { padding: Spacing.two },
}));
