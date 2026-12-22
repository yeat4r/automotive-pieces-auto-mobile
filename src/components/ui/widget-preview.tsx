import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import { Text as RNText, View, type TextStyle, type ViewStyle } from 'react-native';
import { FlexWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import Svg, { Defs, LinearGradient, Rect, Stop, SvgXml } from 'react-native-svg';

import { useSvgId } from '@/hooks/use-svg-id';

type Style = Record<string, unknown>;
type Tag = { style?: Style; children?: ReactNode; text?: string; svg?: string; maxLines?: number };

/**
 * A home-screen widget, on a screen of the app: walks the very elements
 * Android is handed (src/widgets/faces) and lays them out with the app's own
 * views. Not a drawing of the widget — the widget, so the two cannot differ.
 *
 * Android's rules, where they are not React Native's: a box is only as wide
 * as its content unless told otherwise, and boxes piled in an overlap all
 * start from the same corner.
 */
export function WidgetPreview({ children, width, height }: { children: ReactElement; width: number; height: number }) {
  return (
    <View style={{ width, height }} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
      <Part node={children} />
    </View>
  );
}

/** Runs a face's own functions down to the library's tags. */
function resolve(node: ReactNode): ReactElement<Tag> | null {
  let at = node;
  while (isValidElement<Tag>(at) && typeof at.type === 'function' && ![FlexWidget, OverlapWidget, SvgWidget, TextWidget].includes(at.type as never)) {
    at = (at.type as (p: Tag) => ReactNode)(at.props);
  }
  return isValidElement<Tag>(at) ? at : null;
}

function Part({ node, overlaid = false }: { node: ReactNode; overlaid?: boolean }) {
  const tag = resolve(node);
  if (!tag) return null;
  const { style = {}, children, text, svg, maxLines } = tag.props;
  const box = sizes(style);
  const place: Box = overlaid ? { position: 'absolute', top: 0, left: 0 } : {};
  const kind = tag.type as unknown;

  if (kind === TextWidget) {
    const { fontSize, fontFamily, color, textAlign } = style as TextStyle;
    return (
      <RNText numberOfLines={maxLines} allowFontScaling={false} style={[box, place, { fontSize, lineHeight: Math.round(Number(fontSize) * 1.28), fontFamily, color, textAlign }]}>
        {text}
      </RNText>
    );
  }
  if (kind === SvgWidget) {
    return (
      <View style={[box, place]}>
        <SvgXml xml={svg ?? ''} width="100%" height="100%" />
      </View>
    );
  }
  const { backgroundGradient, flexGap, ...rest } = style as Style & { backgroundGradient?: { from: string; to: string }; flexGap?: number };
  const overlap = kind === OverlapWidget;
  return (
    <View style={[{ alignItems: 'flex-start', overflow: 'hidden', ...(rest as ViewStyle), ...(flexGap ? { gap: flexGap } : {}) }, box, place]}>
      {backgroundGradient ? <Gradient from={backgroundGradient.from} to={backgroundGradient.to} /> : null}
      {Children.map(children, (child, i) => (
        <Part key={i} node={child} overlaid={overlap} />
      ))}
    </View>
  );
}

type Box = Pick<ViewStyle, 'width' | 'height' | 'position' | 'top' | 'left'>;

function sizes(style: Style): Box {
  const one = (v: unknown) => (v === 'match_parent' ? '100%' : v === 'wrap_content' ? undefined : (v as number | undefined));
  const out: Box = {};
  if ('width' in style) out.width = one(style.width);
  if ('height' in style) out.height = one(style.height);
  return out;
}

/** Top left to bottom right, the only direction the faces use. */
function Gradient({ from, to }: { from: string; to: string }) {
  const id = useSvgId('widgetNight');
  return (
    <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={from} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
