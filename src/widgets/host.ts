import type { WidgetPlatform } from './platform';

/** The web build has no home screen. Phones answer in host.ios.ts and host.android.tsx. */
export const host: WidgetPlatform = {
  available: false,
  canPin: false,
  show: async () => undefined,
  pin: async () => false,
};
