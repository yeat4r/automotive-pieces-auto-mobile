import { requireOptionalNativeModule } from 'expo';

import { refreshLiveOrders } from '@/services/live-orders';

import { facesNow } from './faces-now';
import { host } from './host.ios';

const TASK = 'apa-widgets';
/** Asked of iOS, which decides: it wakes an app more often the more it is used, and never by the minute. */
const EVERY_MINUTES = 30;

/**
 * An iPhone never runs this app's code from a widget: it only redraws what
 * the app last handed it. The days left count down by themselves (thirty
 * entries ahead, lib/widget-faces), but an order moves when the shop moves
 * it. So iOS is asked to wake the app now and then, just long enough to ask
 * the shop and hand the widget its answer.
 *
 * Not in Expo Go, which has neither widgets nor background tasks: nothing is
 * loaded until both are known to be there.
 */
if (host.available && requireOptionalNativeModule('ExpoBackgroundTask') != null && requireOptionalNativeModule('ExpoTaskManager') != null) {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const BackgroundTask = require('expo-background-task') as typeof import('expo-background-task');
  const TaskManager = require('expo-task-manager') as typeof import('expo-task-manager');
  /* eslint-enable @typescript-eslint/no-require-imports */
  TaskManager.defineTask(TASK, async () => {
    try {
      await refreshLiveOrders({ limit: 3 });
      await host.show(await facesNow());
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
  void BackgroundTask.registerTaskAsync(TASK, { minimumInterval: EVERY_MINUTES }).catch(() => undefined);
}
