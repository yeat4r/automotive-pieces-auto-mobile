import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { familyFor } from '@/constants/theme';
import { useI18n } from '@/i18n/provider';
import { HELD } from '@/lib/text-size';
import borne from './drawn/borne';
import colis from './drawn/colis';
import { Drawing } from './drawing';

/** What a stone is painted in, day and night: the words on it are read against its own white. */
const INK = '#231f20';

/**
 * A kilometre stone, as they stand along the roads here: the figure on its
 * white, what it is about on its yellow cap. A delay is a distance.
 */
export function Milestone({ n, unit, icon, width = 64 }: { n: number; unit: string; icon: React.ComponentProps<typeof Feather>['name']; width?: number }) {
  const { rtl } = useI18n();
  const k = width / 70;
  return (
    <View style={{ width, height: 86 * k }}>
      <Drawing xml={borne} width={width} height={86 * k} />
      <View style={[styles.face, { left: 6 * k, width: 48 * k, top: 14 * k, height: 24 * k }]}>
        <Feather name={icon} size={Math.round(15 * k)} color={INK} />
      </View>
      <View style={[styles.face, { left: 6 * k, width: 48 * k, top: 38 * k, height: 42 * k }]}>
        <Text maxFontSizeMultiplier={HELD} style={{ fontFamily: familyFor('headingStrong', false), fontSize: Math.round(21 * k), lineHeight: Math.round(24 * k), color: INK }}>
          {n}
        </Text>
        <Text maxFontSizeMultiplier={HELD} style={{ fontFamily: familyFor('bodySemi', rtl), fontSize: Math.round(10.5 * k), lineHeight: Math.round(13 * k), color: INK }}>
          {unit}
        </Text>
      </View>
    </View>
  );
}

/** The shop's box, open: the day it is delivered. The artist's (`no-orders.svg`), without its crosses and with the line a small drawing needs. */
export function ParcelArt({ width = 64 }: { width?: number }) {
  return <Drawing xml={colis} width={width} height={(width * 242) / 248} />;
}

const styles = StyleSheet.create({ face: { position: 'absolute', alignItems: 'center', justifyContent: 'center' } });
