import { NativeModules } from 'react-native';
import { requestPinWidget, requestWidgetUpdate } from 'react-native-android-widget';

import { BoardWidget, CarWidget, OrderWidget, QuickWidget } from './faces';
import type { Faces, WidgetName, WidgetPlatform } from './platform';

/** Expo Go has none of this library's native half; a build made with it does. */
const available = NativeModules.AndroidWidget != null;

export function drawing(name: string, faces: Faces, size: { width: number; height: number }) {
  // Two of each: the phone picks by its own setting, and changes with it.
  const order = faces.order[0].props;
  const car = faces.car[0].props;
  if (name === 'OrderWidget') return { light: <OrderWidget face={order} {...size} />, dark: <OrderWidget face={order} ground="dark" {...size} /> };
  if (name === 'CarWidget') return { light: <CarWidget face={car} {...size} />, dark: <CarWidget face={car} ground="dark" {...size} /> };
  if (name === 'BoardWidget') return { light: <BoardWidget face={faces.board[0].props} {...size} />, dark: <BoardWidget face={faces.board[0].props} ground="dark" {...size} /> };
  return { light: <QuickWidget face={faces.quick} {...size} />, dark: <QuickWidget face={faces.quick} ground="dark" {...size} /> };
}

const NAMES: WidgetName[] = ['OrderWidget', 'CarWidget', 'QuickWidget', 'BoardWidget'];

export const host: WidgetPlatform = {
  available,
  canPin: available,
  show: async (faces) => {
    if (!available) return;
    await Promise.all(
      NAMES.map((widgetName) =>
        requestWidgetUpdate({ widgetName, renderWidget: ({ width, height }) => drawing(widgetName, faces, { width, height }) }).catch(() => undefined),
      ),
    );
  },
  pin: (widgetName) => (available ? requestPinWidget({ widgetName }).catch(() => false) : Promise.resolve(false)),
};
