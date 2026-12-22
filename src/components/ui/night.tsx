import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Brand } from '@/constants/theme';
import { useSvgId } from '@/hooks/use-svg-id';

/** The dashboard's night: the navy a dark card is painted in, lighter where the light would come from. Fills its parent. */
export function Night({ rtl = false }: { rtl?: boolean }) {
  const id = useSvgId('night');
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1={rtl ? '1' : '0'} y1="0" x2={rtl ? '0' : '1'} y2="1">
          <Stop offset="0" stopColor={Brand.navy800} />
          <Stop offset="1" stopColor={Brand.navy950} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
