import { Circle, HStack, Image, Rectangle, Spacer, Text, UnevenRoundedRectangle, VStack, ZStack } from '@expo/ui/swift-ui';
import { accessibilityElement, accessibilityLabel, background, containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, multilineTextAlignment, padding, rotationEffect, shapes, strokeBorder, widgetURL } from '@expo/ui/swift-ui/modifiers';
import type { WidgetEnvironment } from 'expo-widgets';

import type { OrderFace } from '@/lib/widget-faces';

/**
 * "Ma commande" on an iPhone's home and lock screens.
 *
 * iOS keeps this function as text and runs it on its own, with the app
 * closed: everything it needs is inside it or in its props. No import but
 * the two libraries above, no constant from this file, no hook. The
 * proportions are those of src/widgets/faces, in Apple's own type.
 *
 * SwiftUI turns a row round for Arabic only when the phone itself is in
 * Arabic, and a widget has no language of its own to say so: the rows are
 * turned here, from the language chosen in the app.
 */
export const OrderWidgetIOS = (props: OrderFace, env: WidgetEnvironment) => {
  'widget';
  const GOLD = '#fbc000';
  const dark = env.colorScheme === 'dark' || env.widgetRenderingMode === 'accented' || env.widgetRenderingMode === 'vibrant';
  const INK = dark ? '#ffffff' : '#0a0a0b';
  const SOFT = dark ? '#aeaeb2' : '#636366';
  const CARD = dark ? '#212121' : '#ffffff';
  const rtl = props.rtl === true;
  const side = rtl ? ('trailing' as const) : ('leading' as const);
  const spoken = [props.title, props.status, props.line].filter(Boolean).join(', ');

  if (env.widgetFamily === 'accessoryInline') {
    return <Text modifiers={[widgetURL(props.url)]}>{props.on ? `${props.title} : ${props.status}` : props.status}</Text>;
  }
  if (env.widgetFamily === 'accessoryCircular') {
    // The road bent into a ring: how far it has come.
    const share = props.on && props.steps > 1 ? props.step / (props.steps - 1) : 0;
    const round = Math.PI * 57;
    const arc = (part: number, colour: string) => (
      <Circle key={colour} modifiers={[foregroundStyle('#00000000'), frame({ width: 62, height: 62 }), strokeBorder({ content: colour, shape: 'circle', style: { lineWidth: 5, lineCap: 'round', dash: [round * part, round * 2] } }), rotationEffect(-90)]} />
    );
    return (
      <ZStack modifiers={[widgetURL(props.url), containerBackground('#00000000', 'widget'), accessibilityElement('ignore'), accessibilityLabel(spoken)]}>
        {arc(1, '#ffffff4d')}
        {share > 0 ? arc(Math.min(0.999, share), '#ffffff') : null}
        <VStack spacing={0}>
          <Image systemName={share >= 1 ? 'checkmark' : 'shippingbox.fill'} size={props.leafDay ? 13 : 20} />
          {props.leafDay ? <Text modifiers={[font({ size: 16, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.5), frame({ maxWidth: 42 })]}>{props.leafDay}</Text> : null}
        </VStack>
      </ZStack>
    );
  }
  if (env.widgetFamily === 'accessoryRectangular') {
    return (
      <VStack alignment={side} spacing={1} modifiers={[frame({ maxWidth: 1000, alignment: side }), widgetURL(props.url), containerBackground('#00000000', 'widget')]}>
        <HStack spacing={4}>
          <Image systemName="shippingbox.fill" size={11} />
          <Text modifiers={[font({ size: 12, weight: 'semibold' }), lineLimit(1)]}>{props.on ? props.ref : props.title}</Text>
        </HStack>
        <Text modifiers={[font({ size: 16, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.7)]}>{props.status}</Text>
        {props.line ? <Text modifiers={[font({ size: 12 }), lineLimit(1), minimumScaleFactor(0.8)]}>{props.line}</Text> : null}
      </VStack>
    );
  }

  const small = env.widgetFamily === 'systemSmall';
  // Tinted home screens drop the background and paint every solid shape in one colour: a card painted by hand would come out as a blank tile.
  const tinted = env.widgetRenderingMode === 'accented' || env.widgetRenderingMode === 'vibrant';
  const card = tinted ? [containerBackground(CARD, 'widget')] : [background(CARD), containerBackground(CARD, 'widget')];

  // The road: gold behind the truck, grey ahead of it, one length for each step.
  const lengths = Math.max(1, props.steps - 1);
  const piece = (i: number, driven: boolean) => {
    const start = rtl ? i === lengths - 1 : i === 0;
    const end = rtl ? i === 0 : i === lengths - 1;
    const colour = foregroundStyle(driven ? GOLD : tinted ? '#ffffff40' : dark ? '#3a3a3c' : '#e6e6ea');
    const size = [frame({ height: 7 }), frame({ maxWidth: 1000 })];
    return start || end ? (
      <UnevenRoundedRectangle key={i} topLeadingRadius={start ? 3.5 : 0} bottomLeadingRadius={start ? 3.5 : 0} topTrailingRadius={end ? 3.5 : 0} bottomTrailingRadius={end ? 3.5 : 0} modifiers={[colour, ...size]} />
    ) : (
      <Rectangle key={i} modifiers={[colour, ...size]} />
    );
  };
  const truck = (
    <ZStack key="truck">
      <Circle modifiers={[foregroundStyle(GOLD), frame({ width: 28, height: 28 })]} />
      <Image systemName="box.truck.fill" size={12} color="#0a0a0b" />
    </ZStack>
  );
  const pieces = Array.from({ length: lengths }, (_, i) => piece(i, i < props.step));
  const road = props.on ? [...pieces.slice(0, props.step), truck, ...pieces.slice(props.step)] : pieces;

  const head = [
    <Text key="title" modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(SOFT), lineLimit(1)]}>{props.title}</Text>,
    <Spacer key="gap" />,
    small ? null : <Text key="ref" modifiers={[font({ size: 11, weight: 'medium' }), foregroundStyle(SOFT), lineLimit(1)]}>{props.ref}</Text>,
  ].filter(Boolean);

  const words = (
    <VStack key="words" alignment={side} spacing={2} modifiers={[frame({ maxWidth: 1000, alignment: side })]}>
      <Text modifiers={[font({ size: props.on ? (small ? 22 : 28) : 17, weight: 'heavy' }), foregroundStyle(INK), lineLimit(props.on ? 1 : 2), minimumScaleFactor(0.65), multilineTextAlignment(side)]}>{props.status}</Text>
      {props.line ? <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(props.late ? (dark ? '#ff7a82' : '#c50e26') : SOFT), lineLimit(small ? 2 : 1), minimumScaleFactor(0.8), multilineTextAlignment(side)]}>{props.line}</Text> : null}
    </VStack>
  );
  // The day it arrives, as a page of a calendar.
  const leaf =
    small || !props.leafDay ? null : (
      <VStack key="leaf" spacing={0} modifiers={[frame({ width: props.leafTop ? 60 : 78, height: 62 }), background(tinted ? '#ffffff26' : dark ? '#2f2f31' : '#f3f3f5', shapes.roundedRectangle({ cornerRadius: 16 }))]}>
        {props.leafTop ? <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(SOFT)]}>{props.leafTop}</Text> : null}
        <Text modifiers={[font({ size: props.leafTop ? 25 : 21, weight: 'heavy' }), foregroundStyle(INK), lineLimit(1), minimumScaleFactor(0.7)]}>{props.leafDay}</Text>
        <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(SOFT)]}>{props.leafFoot}</Text>
      </VStack>
    );
  const middle = [words, leaf].filter(Boolean);

  return (
    <VStack
      alignment={side}
      spacing={0}
      modifiers={[padding({ all: 16 }), frame({ maxWidth: 1000, maxHeight: 1000, alignment: side }), ...card, widgetURL(props.url), accessibilityElement('ignore'), accessibilityLabel(spoken)]}
    >
      <HStack spacing={6}>{rtl ? head.reverse() : head}</HStack>
      <Spacer />
      <HStack spacing={10}>{rtl ? middle.reverse() : middle}</HStack>
      <Spacer />
      <HStack spacing={0}>{rtl ? road.reverse() : road}</HStack>
    </VStack>
  );
};
