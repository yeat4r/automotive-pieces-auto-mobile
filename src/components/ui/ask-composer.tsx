import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import type { ReactNode, Ref } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, useWindowDimensions, View, type TextInputInstance } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';

import { Border, Brand, familyFor, IconSize, Radius, Spacing, studio, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { NavCar } from '@/illustrations/vehicle';
import { PhotoAdviceArt } from '@/illustrations/ways-art';
import type { PickedPhoto } from '@/lib/photo';
import { Spring } from '@/lib/motion';
import { Button } from './button';
import { MakeLogo } from './make-logo';
import { PressScale } from './press-scale';
import { Text } from './text';

/** Rows of the card making room for one another. */
const making = LinearTransition.springify(Spring.smooth.duration).dampingRatio(1).reduceMotion(ReduceMotion.System);

/**
 * A message to the shop, written as any message is: what it is about, the
 * words, the photos and the car, on one card. The page had a box for each,
 * with a title over it, and two buttons for a photo that were larger than
 * the question.
 *
 * `photoFirst` is "Envoyer une photo": the picture is what is asked for, so
 * it has the top of the card and says what to photograph, and the words come
 * second. Once there is one, the card is the ordinary one.
 */
export function AskComposer({
  about,
  value,
  onChange,
  input,
  photos,
  most,
  onPhoto,
  onRemove,
  photoFirst,
  car,
  onCar,
  wrong,
}: {
  /** What the question is about: `AskAbout`. */
  about?: ReactNode;
  value: string;
  onChange: (text: string) => void;
  input: Ref<TextInputInstance>;
  photos: PickedPhoto[];
  /** How many the shop takes. */
  most: number;
  onPhoto: (from: 'camera' | 'library') => void;
  onRemove: (index: number) => void;
  photoFirst: boolean;
  /** The car it is asked for: none yet, or — `undefined` — none to ask about. */
  car: { make: string; slug: string; name: string } | null | undefined;
  onCar: () => void;
  /** Sent with nothing in it. */
  wrong: boolean;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const well = photoFirst && photos.length === 0;
  // Room to write in, on a tall phone as on a short one, and what follows it still in view.
  const { height } = useWindowDimensions();
  const room = Math.min(230, Math.max(120, Math.round(height * 0.24)));
  const placeholder = photoFirst ? t('expert.note') : t('ask.question');
  return (
    <View style={[styles.card, wrong && styles.wrong]}>
      {about}

      {well ? (
        <View style={styles.well}>
          <PhotoAdviceArt width={104} />
          <Text variant="body" style={styles.wellWords}>
            {t('ask.leadPhoto')}
          </Text>
          <View style={[row, styles.wellButtons]}>
            <Button label={t('ask.camera')} accessibilityLabel={t('expert.camera')} icon="camera" onPress={() => onPhoto('camera')} style={styles.flex} />
            <Button label={t('ask.library')} accessibilityLabel={t('ask.fromLibrary')} icon="image" variant="secondary" onPress={() => onPhoto('library')} style={styles.flex} />
          </View>
        </View>
      ) : null}

      <TextInput
        ref={input}
        value={value}
        onChangeText={onChange}
        multiline
        maxLength={1500}
        placeholder={placeholder}
        placeholderTextColor={C.textFaint}
        accessibilityLabel={placeholder}
        style={[styles.input, { minHeight: well ? 74 : room - (photos.length ? 60 : 0) }, { fontFamily: familyFor('body', rtl), textAlign: rtl ? 'right' : 'left', writingDirection: rtl ? 'rtl' : 'ltr' }]}
        testID="ask-body"
      />

      {photos.length ? (
        <Animated.View entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)} style={[row, styles.shots]}>
          {photos.map((p, i) => (
            <Animated.View key={p.uri} layout={making} exiting={FadeOut.duration(140).reduceMotion(ReduceMotion.System)} style={styles.shot}>
              <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors />
              <Pressable accessibilityRole="button" accessibilityLabel={t('expert.remove')} hitSlop={8} onPress={() => onRemove(i)} style={styles.remove}>
                <Feather name="x" size={16} color={Brand.white} />
              </Pressable>
            </Animated.View>
          ))}
        </Animated.View>
      ) : null}

      <View style={[row, styles.tools]}>
        {well ? null : (
          <>
            <Tool icon="camera" label={t('expert.camera')} off={photos.length >= most} onPress={() => onPhoto('camera')} />
            <Tool icon="image" label={t('ask.fromLibrary')} off={photos.length >= most} onPress={() => onPhoto('library')} />
          </>
        )}
        <View style={styles.flex} />
        {car === undefined ? null : (
          <PressScale
            accessibilityRole="button"
            accessibilityLabel={car ? `${car.name}, ${t('home.change')}` : t('expert.addCar')}
            onPress={onCar}
            style={[styles.car, row, rtl ? styles.carRight : styles.carLeft]}
            pressedStyle={styles.pressed}
            testID="ask-car"
          >
            {car ? (
              <MakeLogo name={car.make} slug={car.slug} size={30} lifted={false} />
            ) : (
              <View style={styles.noCar}>
                <NavCar size={16} color={C.text} />
              </View>
            )}
            <Text numberOfLines={1} style={[styles.carName, { fontFamily: familyFor('bodyMedium', rtl) }]}>
              {car ? car.name : t('ask.addCar')}
            </Text>
            <Feather name={car ? 'chevron-down' : 'plus'} size={IconSize.small} color={C.textMuted} />
          </PressScale>
        )}
      </View>
    </View>
  );
}

/** One way to add a photo, at the foot of the card. */
function Tool({ icon, label, off, onPress }: { icon: 'camera' | 'image'; label: string; off: boolean; onPress: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} onPress={onPress} scaleTo={0.92} style={[styles.tool, off && styles.toolOff]} pressedStyle={styles.pressed}>
      <Feather name={icon} size={IconSize.large} color={C.text} />
    </PressScale>
  );
}

/** What the message is about, at the head of the card, as a shop's chat shows the thing one is writing about: its picture, what it is, which one. */
export function AskAbout({ picture, title, line }: { picture: ReactNode; title: string; line?: string | null }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  return (
    <View style={[styles.about, { flexDirection: rtl ? 'row-reverse' : 'row' }]} accessible testID="ask-about">
      {picture}
      <View style={styles.flex}>
        <Text numberOfLines={2} style={[styles.aboutTitle, align, { fontFamily: familyFor('bodySemi', rtl) }]}>
          {title}
        </Text>
        {line ? (
          <Text variant="hint" numberOfLines={1} style={align}>
            {line}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  flex: { flex: 1, minWidth: 0 },
  card: { padding: 12, gap: Spacing.one, borderRadius: 24, backgroundColor: C.card, borderWidth: Border.selected, borderColor: C.card, ...Elevation.resting },
  wrong: { borderColor: C.danger },
  about: { alignItems: 'center', gap: 12, minHeight: 60, padding: Spacing.two, borderRadius: 16, backgroundColor: C.surface },
  aboutTitle: { fontSize: 14, lineHeight: 19, color: C.text },
  input: {
    maxHeight: 280,
    paddingHorizontal: Spacing.two,
    paddingTop: 12,
    paddingBottom: Spacing.two,
    fontSize: 17,
    lineHeight: 25,
    color: C.text,
    textAlignVertical: 'top',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', resize: 'none' } as object) : {}),
  },
  well: { alignItems: 'center', gap: 12, padding: Spacing.three, borderRadius: 16, ...studio(C) },
  wellWords: { maxWidth: 270, textAlign: 'center', color: C.text },
  wellButtons: { alignSelf: 'stretch', gap: Spacing.two },
  shots: { gap: Spacing.two, paddingHorizontal: Spacing.one, paddingBottom: Spacing.two, flexWrap: 'wrap' },
  shot: { width: 92, height: 92, borderRadius: Radius.tile, overflow: 'hidden', backgroundColor: C.surface },
  remove: { position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.62)', alignItems: 'center', justifyContent: 'center' },
  tools: { alignItems: 'center', gap: Spacing.two },
  tool: { width: Tap.min, height: Tap.min, borderRadius: Tap.min / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  toolOff: { opacity: 0.4 },
  pressed: { backgroundColor: C.surfacePressed },
  car: { flexShrink: 1, alignItems: 'center', gap: Spacing.two, minHeight: Tap.min, borderRadius: Tap.min / 2, backgroundColor: C.surface },
  carLeft: { paddingLeft: 7, paddingRight: 14 },
  carRight: { paddingRight: 7, paddingLeft: 14 },
  noCar: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: C.raised },
  carName: { flexShrink: 1, fontSize: 14, lineHeight: 19, color: C.text },
}));
