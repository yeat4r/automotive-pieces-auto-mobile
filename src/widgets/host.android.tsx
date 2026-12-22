import { NativeModules } from 'react-native';
import { requestPinWidget, requestWidgetUpdate } from 'react-native-android-widget';

import { CarWidget, OrderWidget, QuickWidget } from './faces';
import type { Faces, WidgetName, WidgetPlatform } from './platform';

/** Expo Go has none of this library's native half; a build made with it does. */
const available = NativeModules.AndroidWidget != null;

export function drawing(name: string, faces: Faces, size: { width: number; height: number }) {
  if (name === 'OrderWidget') return <OrderWidget face={faces.order[0].props} {...size} />;
  if (name === 'CarWidget') return <CarWidget face={faces.car[0].props} {...size} />;
  return {
    light: <QuickWidget face={faces.quick} {...size} />,
    dark: <QuickWidget face={faces.quick} ground="dark" {...size} />,
  };
}

const NAMES: WidgetName[] = ['OrderWidget', 'CarWidget', 'QuickWidget'];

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
