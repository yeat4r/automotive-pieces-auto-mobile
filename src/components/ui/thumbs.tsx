import { Feather } from '@expo/vector-icons';
import { View } from 'react-native';

import { studio } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { PartImage } from './part-image';

/** Up to three parts' pictures, overlapping like a small stack of boxes: an order, at a glance. */
export function Thumbs({ families, size = 64 }: { families: (string | null)[]; size?: number }) {
  const { C } = useTheme();
  const styles = useStyles();
  const shown = families.length ? families.slice(0, 3) : [null];
  // Small ones stand further apart, or all but the first are only an edge.
  const step = Math.round(size * (size < 56 ? 0.42 : 0.22));
  return (
    <View style={{ height: size, width: size + (shown.length - 1) * step }}>
      {shown.map((f, i) => (
        <View key={i} style={[styles.thumb, { width: size, height: size, borderRadius: Math.round(size / 4), left: i * step, zIndex: shown.length - i, transform: [{ scale: 1 - i * 0.08 }] }]}>
          {f ? <PartImage slug={f} size={Math.round(size * 0.8)} /> : <Feather name="package" size={Math.round(size * 0.38)} color={C.textMuted} />}
        </View>
      ))}
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  thumb: { position: 'absolute', top: 0, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.card, overflow: 'hidden', ...studio(C) },
}));
