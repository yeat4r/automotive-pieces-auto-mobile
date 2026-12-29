import { requireOptionalNativeModule } from 'expo';
import type { Widget } from 'expo-widgets';

import type { BoardFace, CarFace, OrderFace, QuickFace } from '@/lib/widget-faces';

import type { WidgetPlatform } from './platform';

/**
 * Expo Go does not carry the widgets' native half, and importing the library
 * without it throws: nothing below is touched until it is known to be there.
 */
const available = requireOptionalNativeModule('ExpoWidgets') != null;

type Kept = { order: Widget<OrderFace>; car: Widget<CarFace>; quick: Widget<QuickFace>; board: Widget<BoardFace> };
let kept: Kept | null = null;

/** Creating a widget hands its drawing to iOS, which keeps it for when the app is closed. Once per launch. */
function widgets(): Kept {
  if (kept) return kept;
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { createWidget } = require('expo-widgets') as typeof import('expo-widgets');
  const { OrderWidgetIOS } = require('./ios/order') as typeof import('./ios/order');
  const { CarWidgetIOS } = require('./ios/car') as typeof import('./ios/car');
  const { QuickWidgetIOS } = require('./ios/quick') as typeof import('./ios/quick');
  const { BoardWidgetIOS } = require('./ios/board') as typeof import('./ios/board');
  /* eslint-enable @typescript-eslint/no-require-imports */
  kept = {
    order: createWidget('OrderWidget', OrderWidgetIOS),
    car: createWidget('CarWidget', CarWidgetIOS),
    quick: createWidget('QuickWidget', QuickWidgetIOS),
    board: createWidget('BoardWidget', BoardWidgetIOS),
  };
  return kept;
}

export const host: WidgetPlatform = {
  available,
  // iOS lets nobody but the owner of the phone add a widget.
  canPin: false,
  show: async (faces) => {
    if (!available) return;
    try {
      const { order, car, quick, board } = widgets();
      order.updateTimeline(faces.order);
      car.updateTimeline(faces.car);
      quick.updateSnapshot(faces.quick);
      board.updateTimeline(faces.board);
    } catch (error) {
      // A widget that could not be refreshed keeps its last face; the app goes on.
      console.warn('widgets: could not be refreshed', error);
    }
  },
  pin: async () => false,
};
