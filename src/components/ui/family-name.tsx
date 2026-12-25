import type { StyleProp, TextStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { fitName } from '@/lib/fit-word';
import { Text } from './text';

/**
 * A family's name in the room beside or under its picture: whole if it can
 * be, a little smaller if that is what it takes, and cut only after a whole
 * thing (lib/fit-word). The tile round it says the name in full to a screen
 * reader.
 */
export function FamilyName({ name, room, base = 12, style }: { name: string; room: number; base?: number; style?: StyleProp<TextStyle> }) {
  const { C } = useTheme();
  const { text, style: size } = fitName(name, room, base);
  return (
    <Text variant="hint" tone={C.text} numberOfLines={2} style={[style, size]}>
      {text}
    </Text>
  );
}
