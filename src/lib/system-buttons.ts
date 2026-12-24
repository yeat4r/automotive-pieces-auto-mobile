import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * Android's own three buttons — back, home, recents — on a phone that shows
 * them: light over the app's night, dark over its day. They are drawn over
 * the page (edge to edge), and the system does not guess.
 *
 * Asked for only where the build has the module: an app installed before it
 * was added keeps the buttons as they were rather than failing to open.
 */
export function paintSystemButtons(style: 'light' | 'dark') {
  if (Platform.OS !== 'android' || !requireOptionalNativeModule('ExpoNavigationBar')) return;
  // Required here, not imported above: the package asks for its module as it loads.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { NavigationBar } = require('expo-navigation-bar') as typeof import('expo-navigation-bar');
  NavigationBar.setStyle(style);
}
