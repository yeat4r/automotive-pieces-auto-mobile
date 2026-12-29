import { existsSync, readFileSync } from 'node:fs';

import type { ConfigContext, ExpoConfig } from 'expo/config';
import { withEntitlementsPlist, type ConfigPlugin } from 'expo/config-plugins';

/**
 * Three environments, one codebase: development, preview, production.
 *
 * `app.json` holds everything that is the same in all three; this file adds
 * what differs, chosen by `APP_ENV` (set per EAS build profile in eas.json,
 * or on the command line). The rule the specification states and this file
 * enforces: **a development or preview build can never talk to the live
 * shop by accident.**
 *
 *   development — `expo start`. No base URL: config.ts finds the website on
 *                 the developer's machine. API_BASE_URL may point elsewhere,
 *                 but not at production.
 *   preview     — internal builds for testers, against a staging shop on its
 *                 own Neon branch. API_BASE_URL is required, and refused if
 *                 it is the production address.
 *   production  — the store builds, and the installable copy of the same app
 *                 (`apk` in eas.json). The live shop, always.
 *
 * Each environment has its own bundle identifier, so a tester can hold the
 * preview and the store app side by side and never confuse their data.
 *
 * The identifiers below are the proposal written into docs/PLAN.md; the
 * owner confirms them before the first store submission, because once an
 * app is published under an identifier it can never change.
 */

const PRODUCTION_API = 'https://automotive-pieces-auto.vercel.app';
const BASE_ID = 'tn.automotivepiecesauto.app';
const GOOGLE_SERVICES = './google-services.json';

/**
 * Firebase's file, when it knows this build's identifier. The development app
 * and the shop's have one each; Gradle stops the whole build on a file that
 * lacks the one it is building, so such a file is left out and push with it.
 */
function googleServices(id: string): { googleServicesFile?: string } {
  if (!existsSync(GOOGLE_SERVICES)) return {};
  const file = JSON.parse(readFileSync(GOOGLE_SERVICES, 'utf8')) as { client?: { client_info?: { android_client_info?: { package_name?: string } } }[] };
  if (file.client?.some((c) => c.client_info?.android_client_info?.package_name === id)) return { googleServicesFile: GOOGLE_SERVICES };
  console.warn(`google-services.json does not know ${id}: this build has no push. Add the app in Firebase and download the file again.`);
  return {};
}

type AppEnv = 'development' | 'preview' | 'production';

function appEnv(): AppEnv {
  const raw = process.env.APP_ENV ?? 'development';
  if (raw === 'development' || raw === 'preview' || raw === 'production') return raw;
  throw new Error(`APP_ENV must be development, preview or production — got "${raw}".`);
}

function apiBaseUrl(env: AppEnv): string | undefined {
  const given = process.env.API_BASE_URL?.trim().replace(/\/+$/, '');
  if (env === 'production') {
    if (given && given !== PRODUCTION_API) {
      throw new Error(`A production build talks to ${PRODUCTION_API}; API_BASE_URL=${given} is not allowed.`);
    }
    return PRODUCTION_API;
  }
  if (given === PRODUCTION_API) {
    throw new Error(`A ${env} build must not talk to the live shop. Point API_BASE_URL at a staging or local shop.`);
  }
  if (env === 'preview' && !given) {
    throw new Error('A preview build needs API_BASE_URL — the staging shop, on its own Neon branch.');
  }
  return given || undefined;
}

/** The phone's home screen: what the galleries call each widget. The drawings are in src/widgets. */
const WIDGETS = [
  { name: 'OrderWidget', label: 'Ma commande', about: 'Où en est votre commande, et quand elle arrive.' },
  { name: 'CarWidget', label: 'Mon véhicule', about: 'Vidange, contrôle technique et assurance, en un coup d’œil.' },
  { name: 'QuickWidget', label: 'Raccourcis', about: 'Rechercher une pièce, envoyer une photo, ouvrir le garage.' },
  { name: 'BoardWidget', label: 'Tableau de bord', about: 'Votre voiture, votre commande et vos raccourcis, ensemble.' },
] as const;

/** iPhone (expo-widgets): an extension of the app, sharing one App Group with it. */
function iosWidgets(id: string): NonNullable<ExpoConfig['plugins']>[number] {
  const home = ['systemSmall', 'systemMedium'];
  const families = {
    OrderWidget: [...home, 'accessoryRectangular', 'accessoryCircular', 'accessoryInline'],
    CarWidget: [...home, 'accessoryCircular', 'accessoryRectangular'],
    QuickWidget: home,
    BoardWidget: ['systemLarge'],
  };
  return [
    'expo-widgets',
    {
      bundleIdentifier: `${id}.widgets`,
      groupIdentifier: `group.${id}`,
      widgets: WIDGETS.map((w) => ({
        name: w.name,
        displayName: w.label,
        description: w.about,
        supportedFamilies: families[w.name],
        // The cards run to the edge and keep their own margins.
        contentMarginsDisabled: true,
      })),
    },
  ];
}

/** Android (react-native-android-widget): one receiver each, with the app's own type. */
function androidWidgets(): NonNullable<ExpoConfig['plugins']>[number] {
  const cells = { OrderWidget: [4, 2], CarWidget: [2, 2], QuickWidget: [4, 2], BoardWidget: [4, 4] } as const;
  const face = (family: string, weight: string) => `./node_modules/@expo-google-fonts/${family}/${weight}/${family === 'cairo' ? 'Cairo' : 'Montserrat'}_${weight}.ttf`;
  return [
    'react-native-android-widget',
    {
      fonts: [
        ...['500Medium', '600SemiBold', '700Bold'].map((w) => face('montserrat', w)),
        ...['400Regular', '700Bold', '800ExtraBold'].map((w) => face('cairo', w)),
      ],
      widgets: WIDGETS.map((w) => ({
        name: w.name,
        label: w.label,
        description: w.about,
        minWidth: `${cells[w.name][0] * 73 - 16}dp`,
        minHeight: w.name === 'QuickWidget' ? '50dp' : w.name === 'BoardWidget' ? '250dp' : '110dp',
        targetCellWidth: cells[w.name][0],
        targetCellHeight: cells[w.name][1],
        previewImage: `./assets/widgets/${w.name}.png`,
        resizeMode: 'horizontal|vertical',
        // Half an hour is the shortest Android allows. The shortcuts never change by themselves.
        updatePeriodMillis: w.name === 'QuickWidget' ? 0 : 30 * 60_000,
      })),
    },
  ];
}

/**
 * `IOS_FREE_TEAM=1`: a build signed with a free Apple ID, for the owner's
 * own iPhone, seven days at a time. Apple refuses that account the push
 * entitlement, and one refused entitlement fails the whole build, so it is
 * taken out. Everything else is the same app, widgets included. Never set
 * for a store build.
 *
 * First in the plugin list on purpose: the last to run, after every plugin
 * that asks for push has asked.
 */
const withoutPush: ConfigPlugin = (config) =>
  withEntitlementsPlist(config, (mod) => {
    delete mod.modResults['aps-environment'];
    return mod;
  });

export default ({ config }: ConfigContext): ExpoConfig => {
  const env = appEnv();
  const suffix = env === 'production' ? '' : `.${env === 'development' ? 'dev' : 'preview'}`;
  const api = apiBaseUrl(env);
  const freeTeam = process.env.IOS_FREE_TEAM === '1';
  // Its own identifier: Apple ties one to the account that first uses it, and the store's must stay free for the paid one.
  const id = `${BASE_ID}${suffix}${freeTeam ? '.perso' : ''}`;
  if (freeTeam && process.env.EAS_BUILD) throw new Error('IOS_FREE_TEAM is for a build on your own Mac, not for EAS.');

  return {
    ...config,
    name: env === 'production' ? config.name! : `${config.name} (${env === 'development' ? 'dev' : 'test'})`,
    slug: config.slug!,
    ios: {
      ...config.ios,
      bundleIdentifier: id,
      supportsTablet: true,
      // The app uses HTTPS only, which is exempt; saying so skips the
      // export-compliance question on every TestFlight upload.
      infoPlist: { ...config.ios?.infoPlist, ITSAppUsesNonExemptEncryption: false },
    },
    android: {
      ...config.android,
      package: id,
      // Push on Android goes through Firebase (FCM). The owner downloads
      // google-services.json from their Firebase project and drops it at the
      // root; without it the build still works, only push stays off.
      ...googleServices(id),
    },
    plugins: [...(freeTeam ? [withoutPush as unknown as string] : []), ...(config.plugins ?? []), 'expo-background-task', iosWidgets(id), androidWidgets()],
    extra: {
      ...config.extra,
      appEnv: env,
      // Absent rather than null when unset — see config.ts on why that matters.
      ...(api ? { apiBaseUrl: api } : {}),
    },
  };
};
