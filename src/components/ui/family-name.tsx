import { View, type StyleProp, type TextStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { fitName } from '@/lib/fit-word';
import { useTextScale } from '@/lib/text-size';
import { Skeleton } from './skeleton';
import { Text } from './text';

/** How far these names follow a larger text setting: their tiles widen as much (Accueil, the maker's page), or stand fewer to a row (the catalogue). */
export const FAMILY_GROWS = 1.45;

/**
 * A family's name in the room beside or under its picture: whole if it can
 * be, a little smaller if that is what it takes, and cut only after a whole
 * thing (lib/fit-word). The tile round it says the name in full to a screen
 * reader.
 */
export function FamilyName({ name, room, base = 12, style }: { name: string; room: number; base?: number; style?: StyleProp<TextStyle> }) {
  const { C } = useTheme();
  const k = Math.min(useTextScale(), FAMILY_GROWS);
  const lines = k > 1.08 ? 3 : 2;
  const { text, style: size } = fitName(name, room / k, base, lines);
  return (
    <Text variant="hint" tone={C.text} grow={FAMILY_GROWS} numberOfLines={lines} style={[style, size]}>
      {text}
    </Text>
  );
}

/** What stands for a name on its way, in as many lines of `line` as the longest one takes: what is under it does not move when it comes. */
export function NameGhost({ line = 17, lines }: { line?: number; lines?: number }) {
  const k = Math.min(useTextScale(), FAMILY_GROWS);
  return (
    <View style={{ height: (lines ?? (k > 1.08 ? 3 : 2)) * line * k, paddingTop: 3, alignItems: 'center' }}>
      <Skeleton style={{ width: 52, height: 9, borderRadius: 5 }} />
    </View>
  );
}
