import { LocaleProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastHost } from '@/components/ui/toast';
import { AddFlightHost } from '@/components/add-flight';
import { BasketBar } from '@/components/basket-bar';
import { useAppFonts } from '@/hooks/use-app-fonts';
import { ThemeProvider, useTheme } from '@/hooks/use-theme';
import { I18nProvider, useI18n } from '@/i18n/provider';
import { catalogueApi } from '@/api/catalogue';
import { promotionsApi } from '@/api/promotions';
import { shopApi } from '@/api/shop';
import { AuthMoment } from '@/components/auth-moment';
import { OrderMoment } from '@/components/order-moment';
import { Clock, useClock } from '@/components/clock';
import { useStackOptions } from '@/components/stack-options';
import { NotificationRouter } from '@/components/notification-router';
import { OrderWatch } from '@/components/order-watch';
import { Peek } from '@/components/peek';
import { Preloader } from '@/components/preloader';
import { WidgetSync } from '@/components/widget-sync';
import { setAnalyticsContext, track } from '@/services/analytics';
import { installCrashReporting } from '@/services/crash';
import { installNotificationHandler } from '@/services/notifications';
import { useRemoteUpdates } from '@/services/updates';
import { useAccount } from '@/store/account';
import { useAppearance } from '@/store/appearance';
import { useGarage } from '@/store/garage';
import { launchClock, useLaunch } from '@/store/launch';
import { appLocale } from '@/i18n/data-locale';

/**
 * A link straight to a page — a widget, a notification, an address typed —
 * opens it over the tabs, so there is always a way back into the shop.
 */
export const unstable_settings = { anchor: '(tabs)' };

SplashScreen.preventAutoHideAsync();
/**
 * A browser driven by a test (Playwright sets `navigator.webdriver`) skips the
 * launch animation: the suites measure and tap the app, not the logo. Phones
 * and people always see it. e2e/launch.mjs turns the flag off to check it.
 */
const automated = Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.webdriver === true;
if (automated) {
  useLaunch.setState({ over: true });
  launchClock.set(1);
}
const launchOver = () => useLaunch.setState({ over: true });
// Before anything renders: an error on the first frame is the one most worth knowing about.
installCrashReporting();
installNotificationHandler();

/**
 * The app's root.
 *
 * Order matters here. The fonts and the saved locale both have to be settled
 * before the first screen paints, because both change how every screen looks:
 * a screen rendered before the fonts land comes up in the system face and
 * re-flows a moment later, and one rendered before the locale is read comes
 * up in French and re-flows into Arabic. The splash screen stays up until
 * both are done, which is the one thing it is for. Day or night is the same:
 * read before the first screen, or an app kept dark opens on a white flash.
 */
export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <I18nProvider>
          <App />
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function App() {
  const fontsIn = useAppFonts();
  const hourKnown = useAppearance((s) => s.hydrated);
  const settled = fontsIn && hourKnown;
  useRemoteUpdates();
  const [launched, setLaunched] = useState(automated);
  const [warm, setWarm] = useState(false);

  // The home screen's first data, asked for while the launch screen is up.
  // The answers land in the API cache (api/client), so the home reads them
  // there instead of opening on skeletons. A failure is fine: the home asks
  // again and says so itself.
  useEffect(() => {
    void Promise.allSettled([catalogueApi.families(), shopApi.settings(), promotionsApi.all()]).then(() => setWarm(true));
  }, []);

  // Without the launch screen, the native splash goes when the fonts are in;
  // with it, the launch screen takes over on its first frame (onShown below).
  useEffect(() => {
    if (automated && settled) void SplashScreen.hideAsync();
  }, [settled]);

  // Once per launch: is the saved account still signed in, and the funnel's first step.
  useEffect(() => {
    void useAccount.getState().restore();
    setAnalyticsContext(() => ({
      locale: appLocale(),
      engineId: useGarage.getState().active?.engineId ?? null,
      signedIn: useAccount.getState().status === 'signedIn',
    }));
    // ms since the JavaScript started: how long the first screen took to mount.
    track('app_open', { coldStart: true, ms: typeof performance !== 'undefined' ? Math.round(performance.now()) : null });
  }, []);

  const preloader = !launched ? (
    <Preloader mounted={settled} ready={warm} onShown={() => void SplashScreen.hideAsync()} onLeave={launchOver} onDone={() => setLaunched(true)} />
  ) : null;

  // The launch screen keeps one place in the tree from the first frame to
  // the last, so the app arriving underneath it does not restart it.
  return (
    <>
      {settled ? <Shell launching={!launched} /> : null}
      {preloader}
    </>
  );
}

function Shell({ launching }: { launching: boolean }) {
  const stackOptions = useStackOptions();
  const { dark } = useTheme();
  const { rtl } = useI18n();
  const clock = useClock();
  return (
    <>
      {/* By day headers are white, as in the reference, so the clock is
          dark. The home screen's evening road asks for light while it is
          focused. While the launch screen is still over the app, its night
          wins: this one mounts after the launch screen's and would
          otherwise be on top. */}
      <Clock style={launching || dark ? 'light' : 'dark'} />
      {/* The rows of a page turn themselves for Arabic; its header, and the
          way a page comes in and is pushed back out, are the phone's, and it
          is told here. Without it the way back was on the left of one Arabic
          page and on the right of the next. */}
      <LocaleProvider direction={rtl ? 'rtl' : 'ltr'}>
        <Stack screenOptions={{ ...stackOptions, ...clock }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          {/* The staff screens bring their own stack and headers. */}
          <Stack.Screen name="gestion" options={{ headerShown: false }} />
          {/* Comes in under the order's own moment (components/order-moment), which is its way in. */}
          <Stack.Screen name="commande/confirmation/[ref]" options={{ headerShown: false, gestureEnabled: false, animation: 'none' }} />
        </Stack>
      </LocaleProvider>
      {/* Above every screen, so what they say survives the navigation that
          follows it: the basket when something goes in, and everything else. */}
      {/* A part held under the finger, over the page it was in. */}
      <Peek />
      <BasketBar />
      <ToastHost />
      {/* A part flying into the basket, over the headers it lands in. */}
      <AddFlightHost />
      {/* Over everything, toasts included: signing in or out is the moment. */}
      <AuthMoment />
      {/* The shop has an order: the tick, and the ticket under it. */}
      <OrderMoment />
      {/* Orders that moved and answers that came, said while the app is open. */}
      <OrderWatch />
      {/* What the home-screen widgets show, kept in step with the app. */}
      <WidgetSync />
      {Platform.OS !== 'web' ? <NotificationRouter /> : null}
    </>
  );
}

export { RouteError as ErrorBoundary } from '@/components/ui/route-error';
