import { Circle, HStack, Image, Link, Rectangle, Spacer, Text, UnevenRoundedRectangle, VStack, ZStack } from '@expo/ui/swift-ui';
import { accessibilityElement, accessibilityLabel, background, containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, multilineTextAlignment, padding, rotationEffect, shapes, strokeBorder, widgetURL } from '@expo/ui/swift-ui/modifiers';
import type { WidgetEnvironment } from 'expo-widgets';

import type { BoardFace, DialFace } from '@/lib/widget-faces';

/**
 * "Tableau de bord" on an iPhone, the large widget: the car's dials, the
 * order on its road (the search when there is none), and the doors into the
 * app. Each part opens its own page.
 *
 * Run by iOS on its own — see order.tsx for what that asks of this function,
 * and why the dial and the road are written here again rather than shared.
 */
export const BoardWidgetIOS = (props: BoardFace, env: WidgetEnvironment) => {
  'widget';
  const { order, car, quick } = props;
  const GOLD = '#fbc000';
  const tinted = env.widgetRenderingMode === 'accented' || env.widgetRenderingMode === 'vibrant';
  const dark = env.colorScheme === 'dark' || tinted;
  const INK = dark ? '#ffffff' : '#0a0a0b';
  const SOFT = dark ? '#aeaeb2' : '#636366';
  const LATE = dark ? '#ff7a82' : '#c50e26';
  const SOON = dark ? '#ffd23d' : '#8a6100';
  const CARD = dark ? '#212121' : '#ffffff';
  const TILE = tinted ? '#ffffff26' : dark ? '#2f2f31' : '#f3f3f5';
  const LEAF = tinted ? '#ffffff26' : dark ? '#3a3a3c' : '#ffffff';
  const REST = tinted ? '#ffffff40' : dark ? '#3a3a3c' : '#e6e6ea';
  const rtl = car.rtl === true;
  const side = rtl ? ('trailing' as const) : ('leading' as const);
  const card = tinted ? [containerBackground(CARD, 'widget')] : [background(CARD), containerBackground(CARD, 'widget')];
  const wide = frame({ maxWidth: 1000, alignment: side });
  const small = (text: string, key: string, colour = SOFT) => <Text key={key} modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(colour), lineLimit(1), minimumScaleFactor(0.7)]}>{text}</Text>;

  // The car.
  const SIZE = order.on ? 66 : 88;
  const dial = (d: DialFace) => {
    const w = Math.round(SIZE * 0.1);
    const round = Math.PI * (SIZE - w);
    const arc = (share: number, colour: string) => (
      <Circle key={share} modifiers={[foregroundStyle('#00000000'), frame({ width: SIZE, height: SIZE }), strokeBorder({ content: colour, shape: 'circle', style: { lineWidth: w, lineCap: 'round', dash: [round * 0.75 * share, round * 2] } }), rotationEffect(135)]} />
    );
    return (
      <VStack key={d.kind} spacing={1} modifiers={[frame({ maxWidth: 1000 })]}>
        <ZStack>
          {arc(1, d.tone === 'late' && !tinted ? (dark ? '#4f2226' : '#f8d7dc') : REST)}
          {d.share > 0 ? arc(Math.min(0.999, Math.max(d.share, 0.02)), d.tone === 'soon' ? GOLD : dark ? '#ffffff' : '#1c1c1e') : null}
          <VStack spacing={0}>
            <Text modifiers={[font({ size: Math.round(SIZE * 0.28), weight: 'heavy' }), foregroundStyle(d.tone === 'late' ? LATE : INK), lineLimit(1), minimumScaleFactor(0.5), frame({ maxWidth: Math.round(SIZE * 0.68) })]}>{d.value}</Text>
            <Text modifiers={[font({ size: 10, weight: 'medium' }), foregroundStyle(SOFT)]}>{d.unit}</Text>
          </VStack>
        </ZStack>
        {small(d.short, 'name', d.tone === 'late' ? LATE : d.tone === 'soon' ? SOON : INK)}
        {d.until ? small(d.until, 'until') : null}
      </VStack>
    );
  };
  const head = [
    <Text key="name" modifiers={[font({ size: 14, weight: 'bold' }), foregroundStyle(INK), lineLimit(1)]}>{car.name || car.title}</Text>,
    <Spacer key="gap" />,
    small(car.reading || car.engine, 'aside'),
  ];
  const dials = car.dials.map(dial);
  const spokenCar = [car.name || car.title, ...car.dials.map((d) => `${d.label} ${d.value} ${d.unit}`), car.note].filter(Boolean).join(', ');

  // The order, or the search.
  const lengths = Math.max(1, order.steps - 1);
  const piece = (i: number, driven: boolean) => {
    const start = rtl ? i === lengths - 1 : i === 0;
    const end = rtl ? i === 0 : i === lengths - 1;
    const paint = [foregroundStyle(driven ? GOLD : REST), frame({ height: 7 }), frame({ maxWidth: 1000 })];
    return start || end ? (
      <UnevenRoundedRectangle key={i} topLeadingRadius={start ? 3.5 : 0} bottomLeadingRadius={start ? 3.5 : 0} topTrailingRadius={end ? 3.5 : 0} bottomTrailingRadius={end ? 3.5 : 0} modifiers={paint} />
    ) : (
      <Rectangle key={i} modifiers={paint} />
    );
  };
  const truck = (
    <ZStack key="truck">
      <Circle modifiers={[foregroundStyle(GOLD), frame({ width: 28, height: 28 })]} />
      <Image systemName="box.truck.fill" size={12} color="#0a0a0b" />
    </ZStack>
  );
  const pieces = Array.from({ length: lengths }, (_, i) => piece(i, i < order.step));
  const road = [...pieces.slice(0, order.step), truck, ...pieces.slice(order.step)];
  const state = [
    <VStack key="words" alignment={side} spacing={1} modifiers={[wide]}>
      <Text modifiers={[font({ size: 20, weight: 'heavy' }), foregroundStyle(INK), lineLimit(1), minimumScaleFactor(0.7)]}>{order.status}</Text>
      {order.line ? <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(order.late ? LATE : SOFT), lineLimit(1), minimumScaleFactor(0.8)]}>{order.line}</Text> : null}
    </VStack>,
    order.leafDay ? (
      <VStack key="leaf" spacing={0} modifiers={[frame({ width: order.leafTop ? 56 : 74, height: 58 }), background(LEAF, shapes.roundedRectangle({ cornerRadius: 14 }))]}>
        {order.leafTop ? small(order.leafTop, 'top') : null}
        <Text modifiers={[font({ size: order.leafTop ? 22 : 19, weight: 'heavy' }), foregroundStyle(INK), lineLimit(1), minimumScaleFactor(0.7)]}>{order.leafDay}</Text>
        {small(order.leafFoot, 'foot')}
      </VStack>
    ) : null,
  ].filter(Boolean);
  const bar = [
    <ZStack key="lens">
      <Circle modifiers={[foregroundStyle(GOLD), frame({ width: 36, height: 36 })]} />
      <Image systemName="magnifyingglass" size={16} color="#0a0a0b" />
    </ZStack>,
    <Text key="words" modifiers={[font({ size: 15, weight: 'semibold' }), foregroundStyle(INK), lineLimit(1), minimumScaleFactor(0.8)]}>{quick.search}</Text>,
    <Spacer key="gap" />,
  ];

  const symbols = { photo: 'camera.fill', fits: 'checkmark.circle.fill', garage: 'car.fill', orders: 'shippingbox.fill' } as const;
  const doors = quick.actions.map((a) => (
    <Link key={a.icon} destination={a.url} modifiers={[accessibilityLabel(a.label)]}>
      <VStack spacing={4} modifiers={[frame({ height: 56 }), frame({ maxWidth: 1000 }), background(TILE, shapes.roundedRectangle({ cornerRadius: 16 }))]}>
        <Image systemName={symbols[a.icon]} size={17} color={INK} />
        {small(a.label, 'label', INK)}
      </VStack>
    </Link>
  ));

  return (
    <VStack alignment={side} spacing={0} modifiers={[padding({ horizontal: 16, vertical: 14 }), frame({ maxWidth: 1000, maxHeight: 1000, alignment: side }), ...card, widgetURL(car.url)]}>
      <Link destination={car.url} modifiers={[accessibilityElement('ignore'), accessibilityLabel(spokenCar)]}>
        <VStack alignment={side} spacing={8} modifiers={[wide]}>
          <HStack spacing={6}>{rtl ? head.reverse() : head}</HStack>
          {dials.length ? (
            <HStack spacing={0}>{rtl ? dials.reverse() : dials}</HStack>
          ) : (
            <Text modifiers={[font({ size: 20, weight: 'heavy' }), foregroundStyle(INK), lineLimit(2), minimumScaleFactor(0.7), multilineTextAlignment(side)]}>{car.note}</Text>
          )}
        </VStack>
      </Link>
      <Spacer />
      {order.on ? (
        <Link destination={order.url} modifiers={[accessibilityElement('ignore'), accessibilityLabel([order.title, order.status, order.line].filter(Boolean).join(', '))]}>
          <VStack alignment={side} spacing={8} modifiers={[padding({ horizontal: 12, vertical: 10 }), wide, background(TILE, shapes.roundedRectangle({ cornerRadius: 18 }))]}>
            <HStack spacing={10}>{rtl ? state.reverse() : state}</HStack>
            <HStack spacing={0}>{rtl ? road.reverse() : road}</HStack>
          </VStack>
        </Link>
      ) : (
        <Link destination={quick.searchUrl} modifiers={[accessibilityLabel(quick.search)]}>
          <HStack spacing={10} modifiers={[padding({ all: 6 }), frame({ maxWidth: 1000 }), background(TILE, shapes.capsule())]}>
            {rtl ? bar.reverse() : bar}
          </HStack>
        </Link>
      )}
      <Spacer />
      <HStack spacing={8}>{rtl ? doors.reverse() : doors}</HStack>
    </VStack>
  );
};
