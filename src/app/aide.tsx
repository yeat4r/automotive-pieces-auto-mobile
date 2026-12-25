import { Feather, FontAwesome } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { whatsappUrl } from '@/components/ui/shop-contact';
import { SpotlightCard } from '@/components/ui/spotlight-card';
import { Text } from '@/components/ui/text';
import { Border, Brand, familyFor, IconSize, MaxContentWidth, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useShopSettings } from '@/hooks/use-shop-settings';
import { PhotoAdviceArt } from '@/illustrations/ways-art';
import { useI18n } from '@/i18n/provider';
import { ltr } from '@/lib/format';
import { track } from '@/services/analytics';
import { useGarage, vehicleLabel } from '@/store/garage';
import { useQuestions } from '@/store/questions';

/**
 * Aide & contact — every way to reach the shop, the one that always works
 * first.
 *
 * A navy card asks the question and holds the answer that always works:
 * "Poser une question" goes to the shop's own inbox from the app (/demande)
 * and comes back answered there. Under it, grouped rows as a settings page
 * draws them: what the app does (a photo of the part, the questions already
 * asked), then the shop's own channels — WhatsApp, the phone, e-mail — each
 * with the number or address it dials, and each only once the shop has
 * filled it in (Espace boutique → Paramètres), never a placeholder that
 * rings nobody. Last, the hours and the address, when the shop gave them.
 * The WhatsApp message is written in advance, with the car from the garage:
 * the first thing the counter would ask.
 */
export default function HelpScreen() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const router = useRouter();
  const settings = useShopSettings();
  const active = useGarage((s) => s.active);
  const asked = useQuestions((s) => s.questions.length);
  const c = settings.status === 'loaded' ? settings.data.contact : null;
  const address = c?.address ?? (settings.status === 'loaded' ? (settings.data.pickup?.address ?? null) : null);
  const vehicle = vehicleLabel(active);
  const message = vehicle ? t('help.messageVehicle', { vehicle }) : t('help.message');
  const open = (url: string) => Linking.openURL(url).catch(() => undefined);
  const channels = Boolean(c && (c.whatsapp || c.phone || c.email));

  return (
    <>
      <Stack.Screen options={{ title: t('account.help') }} />
      <ScrollView contentContainerStyle={styles.scroll} style={styles.root}>
        <View style={styles.column}>
          <SpotlightCard title={t('help.heroTitle')} lead={t('help.heroLead')} art={(width) => <PhotoAdviceArt width={width} />} ratio={150 / 160} testID="help-hero">
            <Button label={t('help.ask')} icon="message-square" onPress={() => router.push('/demande')} testID="help-ask" />
          </SpotlightCard>

          <Section title={t('help.inApp')}>
            <HelpRow
              icon={<Feather name="camera" size={19} color={C.text} />}
              title={t('help.photo')}
              detail={t('help.lead')}
              onPress={() => router.push({ pathname: '/demande', params: { photo: '1' } })}
              last={!asked}
            />
            {asked ? (
              <HelpRow
                icon={<Feather name="inbox" size={19} color={C.text} />}
                title={t('help.myQuestions')}
                detail={String(asked)}
                onPress={() => router.push('/compte/questions')}
                last
              />
            ) : null}
          </Section>

          {channels && c ? (
            <Section title={t('help.reachShop')}>
              {c.whatsapp ? (
                <HelpRow
                  icon={<FontAwesome name="whatsapp" size={21} color={Brand.white} />}
                  iconStyle={styles.iconWhatsapp}
                  title={t('help.whatsapp')}
                  detail={t('help.whatsappWhy')}
                  onPress={() => {
                    track('whatsapp_opened', { from: 'help', vehicle: Boolean(vehicle) });
                    void open(whatsappUrl(c.whatsapp!, message));
                  }}
                  last={!c.phone && !c.email}
                />
              ) : null}
              {c.phone ? (
                <HelpRow
                  icon={<Feather name="phone" size={19} color={C.text} />}
                  title={t('help.call')}
                  detail={ltr(c.phone)}
                  onPress={() => void open(`tel:${c.phone?.replace(/[^\d+]/g, '')}`)}
                  last={!c.email}
                />
              ) : null}
              {c.email ? (
                <HelpRow
                  icon={<Feather name="mail" size={19} color={C.text} />}
                  title={t('help.mail')}
                  detail={c.email}
                  onPress={() => void open(`mailto:${c.email}?subject=${encodeURIComponent(t('help.title'))}&body=${encodeURIComponent(message)}`)}
                  last
                />
              ) : null}
            </Section>
          ) : null}

          {c?.hours || address ? (
            <Section title={t('help.practical')}>
              {c?.hours ? (
                <InfoRow icon="clock" label={t('help.hoursLabel')} value={c.hours} last={!address} />
              ) : null}
              {address ? <InfoRow icon="map-pin" label={t('help.addressLabel')} value={address} last /> : null}
            </Section>
          ) : null}
        </View>
      </ScrollView>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { textAlign: rtl ? 'right' : 'left', fontFamily: familyFor('heading', rtl) }]}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function HelpRow({
  icon,
  iconStyle,
  title,
  detail,
  onPress,
  last = false,
}: {
  icon: React.ReactNode;
  iconStyle?: object;
  title: string;
  detail?: string | null;
  onPress: () => void;
  last?: boolean;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}, ${detail}` : title}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { flexDirection: rtl ? 'row-reverse' : 'row' }, !last && styles.rule, pressed && styles.pressed]}
    >
      <View style={[styles.icon, iconStyle]}>{icon}</View>
      <View style={styles.flex}>
        <Text style={[styles.rowTitle, align, { fontFamily: familyFor('bodySemi', rtl) }]}>{title}</Text>
        {detail ? (
          <Text variant="hint" tone={C.textMuted} numberOfLines={2} style={align}>
            {detail}
          </Text>
        ) : null}
      </View>
      <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={IconSize.medium} color={C.textMuted} />
    </Pressable>
  );
}

function InfoRow({ icon, label, value, last = false }: { icon: React.ComponentProps<typeof Feather>['name']; label: string; value: string; last?: boolean }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  return (
    <View style={[styles.row, { flexDirection: rtl ? 'row-reverse' : 'row' }, !last && styles.rule]}>
      <View style={styles.icon}>
        <Feather name={icon} size={19} color={C.text} />
      </View>
      <View style={styles.flex}>
        <Text variant="hint" tone={C.textMuted} style={align}>
          {label}
        </Text>
        <Text style={[styles.rowTitle, align, { fontFamily: familyFor('body', rtl) }]}>{value}</Text>
      </View>
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  root: { backgroundColor: C.background },
  scroll: { paddingBottom: Spacing.six },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.four,
  },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  section: { gap: Spacing.two },
  sectionTitle: { fontSize: 17, lineHeight: 23, color: C.text },
  card: { borderRadius: Radius.card, borderWidth: Border.thin, borderColor: C.border, backgroundColor: C.card, overflow: 'hidden' },
  row: { alignItems: 'center', gap: Spacing.three, minHeight: Tap.min + 20, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  rule: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
  pressed: { backgroundColor: C.surface },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  iconWhatsapp: { backgroundColor: Brand.green700 },
  rowTitle: { fontSize: 15, lineHeight: 20, color: C.text },
}));
