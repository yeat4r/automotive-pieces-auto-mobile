import { View } from 'react-native';

import { plate, studio } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { PartImage } from './part-image';

export type Piled = { key: string; familySlug?: string | null; imageUrl?: string | null };

/** What is in an order, at a glance: its first parts, one over the edge of the other, as they lie on the basket's bar (components/basket-bar). */
export function PartPile({ parts, size = 46, most = 3 }: { parts: Piled[]; size?: number; most?: number }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  const shown = parts.slice(0, most);
  const step = Math.round(size * 0.36);
  return (
    <View style={{ width: size + Math.max(0, shown.length - 1) * step, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {shown.map((part, i) => (
        <View key={part.key} style={[styles.thumb, { width: size, height: size, borderRadius: size * 0.3, zIndex: i }, rtl ? { right: i * step } : { left: i * step }, part.imageUrl ? styles.photo : null]}>
          <PartImage slug={part.familySlug ?? ''} imageUrl={part.imageUrl ?? null} size={Math.round(size * 0.82)} />
        </View>
      ))}
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  thumb: { position: 'absolute', top: 0, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 2, borderColor: C.card, ...studio(C) },
  photo: plate(C),
}));
