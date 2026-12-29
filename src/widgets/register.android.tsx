import { NativeModules } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { refreshLiveOrders } from '@/services/live-orders';

import { facesNow } from './faces-now';
import { drawing } from './host.android';

/**
 * Android wakes this, with no screen, when a widget is added, resized, or
 * every half hour (app.config.ts). It is drawn at once from what the phone
 * knows; then, for the order, the shop is asked where it is and the widget
 * drawn again if that moved.
 *
 * Imported by the app's entry (index.ts), after the router: the phone must
 * find it before any screen exists.
 */
if (NativeModules.AndroidWidget != null) {
  registerWidgetTaskHandler(async ({ widgetAction, widgetInfo, renderWidget }) => {
    if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
    const { widgetName, width, height } = widgetInfo;
    const draw = async () => renderWidget(drawing(widgetName, await facesNow(), { width, height }));
    await draw();
    if ((widgetName === 'OrderWidget' || widgetName === 'BoardWidget') && widgetAction !== 'WIDGET_RESIZED' && (await refreshLiveOrders({ limit: 3 })).length) await draw();
  });
}
