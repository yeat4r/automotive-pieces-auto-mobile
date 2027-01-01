/* global jest */
/**
 * An iPhone, as far as the app can tell.
 *
 * The suites in e2e/ drive the web build. They see a page drawn wrong, and
 * they cannot see a line that only runs on an iPhone: on December 25, 2026
 * the owner's phone showed an error on every list of parts while every suite
 * passed, because the link that zooms into a part (components/ui/zoom) is
 * iOS's alone. Here the screens run in Node with iOS's own files, iOS's own
 * branches and the version of iOS that is asked for. The native parts answer
 * as jest-expo has them answer. Nothing is drawn: this says that a screen
 * opens and does what is tapped, not what it looks like.
 *
 * The shop's answers are in shop.json, recorded from a local shop
 * (record.mjs), so this needs neither a network nor a database.
 */
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const mockKeychain = new Map();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key) => mockKeychain.get(key) ?? null,
  setItemAsync: async (key, value) => void mockKeychain.set(key, value),
  deleteItemAsync: async (key) => void mockKeychain.delete(key),
}));

// The real Reanimated, in the form it takes in a test. It is asked for now, so
// that the emptier stand-in expo-router's kit would put there comes too late.
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated'));
require('react-native-reanimated');

/** Notifications: nothing has come, nobody has been asked, whoever is asked says yes, and whoever listens can stop. */
const mockNotifications = new Proxy(
  { AndroidImportance: {}, setNotificationHandler() {}, useLastNotificationResponse: () => null, SchedulableTriggerInputTypes: { DATE: 'date' }, getPermissionsAsync: async () => ({ status: 'undetermined', granted: false, canAskAgain: true }), requestPermissionsAsync: async () => ({ status: 'granted', granted: true, canAskAgain: true }), scheduleNotificationAsync: async () => 'reminder', cancelScheduledNotificationAsync: async () => undefined },
  { get: (known, name) => (name in known || typeof name === 'symbol' || name === '__esModule' ? known[name] : (known[name] = /^add.*Listener$/.test(name) ? () => ({ remove() {} }) : async () => undefined)) },
);
jest.mock('expo-notifications', () => mockNotifications);

// Where something is on the screen: the kit's stand-in never says, a phone does. (That the app goes on
// when it is not told is src/lib/__tests__/where.test.ts.)
require('./node_modules/@react-native/jest-preset/jest/MockNativeMethods').default.measureInWindow.mockImplementation((tell) => tell(16, 300, 170, 240));

const { Platform } = require('react-native');
Object.defineProperty(Platform, 'Version', { configurable: true, get: () => global.IPHONE });
// The app as a customer has it, a build of its own: jest-expo says it runs inside Expo Go, which is only ever the developer's.
jest.mock('expo', () => Object.defineProperty({ ...jest.requireActual('expo') }, 'isRunningInExpoGo', { value: () => false }));
// Liquid glass is asked of the phone, not of the number: jest-expo has it answer yes to both, and iOS 18 was tested with the bar of iOS 26.
jest.mock('expo-glass-effect', () => ({ ...jest.requireActual('expo-glass-effect'), isLiquidGlassAvailable: () => parseInt(global.IPHONE, 10) >= 26 }));
// The new architecture, as on every iPhone since Expo SDK 55: with it the system's own views are asked for (expo-router's zoom).
global.RN$Bridgeless = true;
global.RN$registerCallableModule = () => {};

/** Everything the app said was wrong, for the test to look at (phone.js). */
const complaints = [];
// Said of the way these tests are compiled, not of the app.
const OURS = /^Codegen didn't run for /;
for (const how of ['error', 'warn']) {
  console[how] = (...words) => {
    const said = words.map((w) => (w instanceof Error ? (w.stack ?? w.message) : String(w))).join(' ');
    if (!OURS.test(said)) complaints.push(`${how}: ${said}`.slice(0, 900));
  };
}

global.__phone = { keychain: mockKeychain, complaints };
global.fetch = require('./shop').answer;
