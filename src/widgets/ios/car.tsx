import { Circle, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { accessibilityElement, accessibilityLabel, background, containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, multilineTextAlignment, padding, rotationEffect, strokeBorder, widgetURL } from '@expo/ui/swift-ui/modifiers';
import type { WidgetEnvironment } from 'expo-widgets';

import type { CarFace, DialFace } from '@/lib/widget-faces';

/**
 * "Mon véhicule" on an iPhone: the upkeep dials, from the owner's own
 * numbers. Run by iOS on its own, with the app closed — see order.tsx for
 * what that asks of this function.
 *
 * A dial is a circle's border drawn as a single dash: the dash is as long
 * as the arc, the gap longer than the circle, and the whole turned so that
 * it opens at the bottom like a car's.
 */
export const CarWidgetIOS = (props: CarFace, env: WidgetEnvironment) => {
  'widget';
  const GOLD = '#fbc000';
  const dark = env.colorScheme === 'dark' || env.widgetRenderingMode === 'accented' || env.widgetRenderingMode === 'vibrant';
  const INK = dark ? '#ffffff' : '#0a0a0b';
  const SOFT = dark ? '#aeaeb2' : '#636366';
  const LATE = dark ? '#ff7a82' : '#c50e26';
  const SOON = dark ? '#ffd23d' : '#8a6100';
  const CARD = dark ? '#212121' : '#ffffff';
  const rtl = props.rtl === true;
  const side = rtl ? ('trailing' as const) : ('leading' as const);
  const dials = props.dials || [];
  const first = dials[props.first];
  const symbols = { oil: 'drop.fill', inspection: 'checkmark.seal.fill', insurance: 'shield.fill' } as const;
  const spoken = [props.name || props.title, ...dials.map((d) => `${d.label} ${d.value} ${d.unit}`), props.note].filter(Boolean).join(', ');

  const ring = (d: DialFace, size: number, track: string, fill: string) => {
    const w = Math.round(size * 0.1);
    const round = Math.PI * (size - w);
    const arc = (share: number, colour: string) => (
      <Circle
        key={share}
        modifiers={[foregroundStyle('#00000000'), frame({ width: size, height: size }), strokeBorder({ content: colour, shape: 'circle', style: { lineWidth: w, lineCap: 'round', dash: [round * 0.75 * share, round * 2] } }), rotationEffect(135)]}
      />
    );
    return [arc(1, track), d.share > 0 ? arc(Math.min(0.999, Math.max(d.share, 0.02)), fill) : null];
  };

  if (env.widgetFamily === 'accessoryCircular') {
    if (!first) return <Image systemName="car.fill" size={22} modifiers={[widgetURL(props.url), containerBackground('#00000000', 'widget')]} />;
    return (
      <ZStack modifiers={[widgetURL(props.url), containerBackground('#00000000', 'widget'), accessibilityElement('ignore'), accessibilityLabel(spoken)]}>
        {ring(first, 64, '#ffffff4d', '#ffffff')}
        <VStack spacing={0}>
          <Image systemName={symbols[first.kind]} size={11} />
          <Text modifiers={[font({ size: 16, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.5), frame({ maxWidth: 44 })]}>{first.value}</Text>
        </VStack>
      </ZStack>
    );
  }
  if (env.widgetFamily === 'accessoryRectangular') {
    return (
      <VStack alignment={side} spacing={1} modifiers={[frame({ maxWidth: 1000, alignment: side }), widgetURL(props.url), containerBackground('#00000000', 'widget')]}>
        <HStack spacing={4}>
          <Image systemName="car.fill" size={11} />
          <Text modifiers={[font({ size: 12, weight: 'semibold' }), lineLimit(1)]}>{props.name || props.title}</Text>
        </HStack>
        <Text modifiers={[font({ size: 16, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.7)]}>{first ? `${first.value} ${first.unit}` : props.note}</Text>
        {first ? <Text modifiers={[font({ size: 12 }), lineLimit(1), minimumScaleFactor(0.8)]}>{first.label}</Text> : null}
      </VStack>
    );
  }

  const small = env.widgetFamily === 'systemSmall';
  const tinted = env.widgetRenderingMode === 'accented' || env.widgetRenderingMode === 'vibrant';
  const card = tinted ? [containerBackground(CARD, 'widget')] : [background(CARD), containerBackground(CARD, 'widget')];
  const root = [padding({ all: 16 }), frame({ maxWidth: 1000, maxHeight: 1000, alignment: side }), ...card, widgetURL(props.url), accessibilityElement('ignore'), accessibilityLabel(spoken)];

  const dialView = (d: DialFace, size: number) => (
    <ZStack key={d.kind}>
      {ring(d, size, tinted ? '#ffffff33' : d.tone === 'late' ? (dark ? '#4f2226' : '#f8d7dc') : dark ? '#3a3a3c' : '#e6e6ea', d.tone === 'soon' ? GOLD : dark ? '#ffffff' : '#1c1c1e')}
      <VStack spacing={0}>
        <Text modifiers={[font({ size: Math.round(size * 0.28), weight: 'heavy' }), foregroundStyle(d.tone === 'late' ? LATE : INK), lineLimit(1), minimumScaleFactor(0.5), frame({ maxWidth: Math.round(size * 0.68) })]}>{d.value}</Text>
        <Text modifiers={[font({ size: Math.max(9, Math.round(size * 0.12)), weight: 'medium' }), foregroundStyle(SOFT)]}>{d.unit}</Text>
      </VStack>
    </ZStack>
  );
  const tone = (d: DialFace, calm: string) => (d.tone === 'late' ? LATE : d.tone === 'soon' ? SOON : calm);

  if (!first) {
    return (
      <VStack alignment={side} spacing={4} modifiers={root}>
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(SOFT)]}>{props.title}</Text>
        <Spacer />
        <Text modifiers={[font({ size: small ? 18 : 22, weight: 'heavy' }), foregroundStyle(INK), lineLimit(2), minimumScaleFactor(0.7), multilineTextAlignment(side)]}>{props.name || props.note}</Text>
        {props.name ? <Text modifiers={[font({ size: 12, weight: 'medium' }), foregroundStyle(SOFT), lineLimit(3), multilineTextAlignment(side)]}>{props.note}</Text> : null}
      </VStack>
    );
  }

  if (small) {
    return (
      <VStack spacing={0} modifiers={[...root.slice(0, 1), frame({ maxWidth: 1000, maxHeight: 1000 }), ...root.slice(2)]}>
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(SOFT), lineLimit(1), minimumScaleFactor(0.8)]}>{props.name}</Text>
        <Spacer />
        {dialView(first, 84)}
        <Spacer />
        <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(tone(first, INK)), lineLimit(1), minimumScaleFactor(0.8)]}>{first.label}</Text>
      </VStack>
    );
  }

  const head = [
    <Text key="name" modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(INK), lineLimit(1)]}>{props.name}</Text>,
    <Spacer key="gap" />,
    <Text key="engine" modifiers={[font({ size: 11, weight: 'medium' }), foregroundStyle(SOFT), lineLimit(1)]}>{props.reading || props.engine}</Text>,
  ];
  const row = dials.map((d) => (
    <VStack key={d.kind} spacing={3} modifiers={[frame({ maxWidth: 1000 })]}>
      {dialView(d, 72)}
      <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(tone(d, SOFT)), lineLimit(1), minimumScaleFactor(0.7)]}>{d.short}</Text>
    </VStack>
  ));
  return (
    <VStack alignment={side} spacing={0} modifiers={root}>
      <HStack spacing={6}>{rtl ? head.reverse() : head}</HStack>
      <Spacer />
      <HStack spacing={0}>{rtl ? row.reverse() : row}</HStack>
    </VStack>
  );
};
