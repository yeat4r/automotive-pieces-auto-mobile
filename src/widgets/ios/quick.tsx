import { Circle, HStack, Image, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { accessibilityLabel, background, containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, multilineTextAlignment, padding, shapes, widgetURL } from '@expo/ui/swift-ui/modifiers';
import type { WidgetEnvironment } from 'expo-widgets';

import type { QuickFace } from '@/lib/widget-faces';

/**
 * "Raccourcis" on an iPhone: the search, and three doors into the app. Run
 * by iOS on its own — see order.tsx for what that asks of this function.
 *
 * A small widget is one button, whatever is drawn on it (iOS opens a single
 * address from it), so the small one is the search alone.
 */
export const QuickWidgetIOS = (props: QuickFace, env: WidgetEnvironment) => {
  'widget';
  const tinted = env.widgetRenderingMode === 'accented' || env.widgetRenderingMode === 'vibrant';
  const dark = env.colorScheme === 'dark' || tinted;
  const ground = dark ? '#212121' : '#ffffff';
  const ink = dark ? '#ffffff' : '#0a0a0b';
  const tile = tinted ? '#ffffff26' : dark ? '#2f2f31' : '#f3f3f5';
  const rtl = props.rtl === true;
  const side = rtl ? ('trailing' as const) : ('leading' as const);
  const paint = tinted ? [containerBackground(ground, 'widget')] : [background(ground), containerBackground(ground, 'widget')];
  const symbols = { photo: 'camera.fill', fits: 'checkmark.circle.fill', garage: 'car.fill', orders: 'shippingbox.fill' } as const;

  const lens = (size: number) => (
    <ZStack key="lens">
      <Circle modifiers={[foregroundStyle('#fbc000'), frame({ width: size, height: size })]} />
      <Image systemName="magnifyingglass" size={Math.round(size * 0.44)} color="#0a0a0b" />
    </ZStack>
  );

  if (env.widgetFamily === 'systemSmall') {
    return (
      <VStack alignment={side} spacing={0} modifiers={[padding({ all: 16 }), frame({ maxWidth: 1000, maxHeight: 1000, alignment: side }), ...paint, widgetURL(props.searchUrl)]}>
        {lens(44)}
        <Spacer />
        <Text modifiers={[font({ size: 18, weight: 'heavy' }), foregroundStyle(ink), lineLimit(3), minimumScaleFactor(0.7), multilineTextAlignment(side)]}>{props.search}</Text>
      </VStack>
    );
  }

  const bar = [
    lens(36),
    <Text key="words" modifiers={[font({ size: 15, weight: 'semibold' }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.8)]}>{props.search}</Text>,
    <Spacer key="gap" />,
  ];
  const doors = props.actions.map((a) => (
    <Link key={a.icon} destination={a.url} modifiers={[accessibilityLabel(a.label)]}>
      <VStack spacing={4} modifiers={[frame({ height: 62 }), frame({ maxWidth: 1000 }), background(tile, shapes.roundedRectangle({ cornerRadius: 16 }))]}>
        <Image systemName={symbols[a.icon]} size={18} color={ink} />
        <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.8)]}>{a.label}</Text>
      </VStack>
    </Link>
  ));
  return (
    <VStack spacing={10} modifiers={[padding({ all: 14 }), frame({ maxWidth: 1000, maxHeight: 1000 }), ...paint]}>
      <Link destination={props.searchUrl} modifiers={[accessibilityLabel(props.search)]}>
        <HStack spacing={10} modifiers={[padding({ all: 6 }), frame({ maxWidth: 1000 }), background(tile, shapes.capsule())]}>
          {rtl ? bar.reverse() : bar}
        </HStack>
      </Link>
      <HStack spacing={8}>{rtl ? doors.reverse() : doors}</HStack>
    </VStack>
  );
};
