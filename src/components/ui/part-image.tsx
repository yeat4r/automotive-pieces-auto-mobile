import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { API_BASE_URL } from '@/constants/config';
import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { PartArtwork } from '@/illustrations/parts';
import { familyRender } from '@/illustrations/renders';
import { useI18n } from '@/i18n/provider';
import { PICTURE } from '@/lib/motion';
import { HELD } from '@/lib/text-size';
import { Text } from './text';

/**
 * The picture for a part or a family — always the shop's own, from the
 * website the owner manages in /admin.
 *
 * In order:
 *
 *   1. the photograph or image uploaded in the admin (`imageUrl`, served
 *      from the website's /api/images/<id>) — a product photo from
 *      /admin/catalogue's product form, a family picture from its category
 *      form;
 *   2. otherwise the family's studio render bundled in the app
 *      (illustrations/renders) — a photograph-like picture of that kind of
 *      part, branded by nobody;
 *   3. for a family nobody has rendered yet, the website's illustration,
 *      /api/part-art/<slug>.svg, and offline the bundled copy of it.
 *
 * `tagIllustration` is for a *product*: when what is shown is not a
 * photograph of that product, a small "Illustration" says so on it. A
 * family's own tile needs no tag — it is a picture of the family.
 *
 * `size` is the square the picture fills; photos are contained, never
 * cropped — a brake pad cropped square loses the shape that identifies it.
 *
 * By night a contained photograph keeps a white ground of its own: it was
 * shot on white, and its edges would show on anything darker. The drawings
 * have a night version (`?theme=dark`), and the renders stand on any ground.
 */
export function PartImage({
  slug,
  imageUrl,
  size,
  label,
  fit = 'contain',
  tagIllustration = false,
  plate = false,
  drawn = false,
}: {
  /** The family (or category) slug, for the drawing. */
  slug: string;
  imageUrl?: string | null;
  size: number;
  label?: string;
  /**
   * `cover` for a family's picture in a round tile, which should fill it;
   * `contain` (the default) for a part photo, which must never be cropped.
   */
  fit?: 'contain' | 'cover';
  /** A product shown without its own photograph: say so on the picture. */
  tagIllustration?: boolean;
  /** It stands in the middle of the plate it is put on, and what is said of it goes to the plate's corner. */
  plate?: boolean;
  /**
   * Skip the studio render for the shop's flat drawing — the catalogue's
   * four-across family grid, where small renders read as grey smudges and
   * the drawings read as icons.
   */
  drawn?: boolean;
}) {
  const { C, dark } = useTheme();
  const [photoFailed, setPhotoFailed] = useState(false);
  const [iconFailed, setIconFailed] = useState(false);
  const render = drawn ? null : familyRender(slug);

  if (imageUrl && !photoFailed) {
    return (
      <Image
        source={{ uri: imageUrl.startsWith('http') ? imageUrl : `${API_BASE_URL}${imageUrl}` }}
        style={[{ width: size, height: size }, dark && fit === 'contain' && { backgroundColor: C.plate, borderRadius: Math.min(12, size / 6) }]}
        contentFit={fit}
        transition={PICTURE}
        accessibilityLabel={label}
        onError={() => setPhotoFailed(true)}
      />
    );
  }

  if (render) {
    return (
      <View style={plate ? styles.onPlate : { width: size, height: size }}>
        <Image source={render} style={{ width: size, height: size }} contentFit="contain" accessibilityLabel={label} />
        {!tagIllustration ? null : plate ? <PlateTag /> : <IllustrationTag />}
      </View>
    );
  }

  if (!iconFailed) {
    return (
      <Image
        source={{ uri: `${API_BASE_URL}/api/part-art/${encodeURIComponent(slug)}.svg${dark ? '?theme=dark' : ''}` }}
        style={{ width: size, height: size }}
        contentFit="contain"
        transition={PICTURE}
        // Cached across launches: the drawings change when the shop edits
        // them, not every session, and the tile should not flash empty.
        cachePolicy="memory-disk"
        accessibilityLabel={label}
        onError={() => setIconFailed(true)}
      />
    );
  }

  return <PartArtwork slug={slug} size={size} color={C.text} accent={C.surfacePressed} />;
}

function IllustrationTag() {
  const { dark } = useTheme();
  const { t, rtl } = useI18n();
  return (
    <View style={[styles.tag, dark && styles.tagNight, rtl ? { left: 0 } : { right: 0 }]} pointerEvents="none">
      <Text maxFontSizeMultiplier={HELD} style={styles.tagText}>{t('look.illustration')}</Text>
    </View>
  );
}

/** The same on a small plate, one of many: said in the near corner, under the breath; the far one has the "+". */
function PlateTag() {
  const { C } = useTheme();
  const { t, rtl } = useI18n();
  return (
    <View style={[styles.plateTag, rtl ? { right: 9 } : { left: 9 }]} pointerEvents="none">
      <Text maxFontSizeMultiplier={HELD} tone={C.textMuted} style={styles.plateTagText}>{t('look.illustration')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    position: 'absolute',
    bottom: 0,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(28,28,30,0.62)',
  },
  tagNight: { backgroundColor: 'rgba(0,0,0,0.6)' },
  tagText: { fontSize: 11, lineHeight: 14, color: Brand.white },
  onPlate: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  plateTag: { position: 'absolute', bottom: 6 },
  plateTagText: { fontSize: 10, lineHeight: 13 },
});
