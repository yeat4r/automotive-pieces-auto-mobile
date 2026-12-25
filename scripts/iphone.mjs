/**
 * The shop's app on your own iPhone, from a Mac, with a free Apple account.
 *
 *   npm run iphone
 *
 * One command, and it says what is missing instead of failing half an hour
 * in: each step below is looked at first, in the order it has to be done, and
 * the first one that is not ready is explained in the owner's words.
 *
 * Apple lets a free account install on its own phone for seven days at a
 * time, without push notifications (app.config.ts, IOS_FREE_TEAM). Running
 * this again renews it. The native project is made afresh each time: Expo
 * asks Apple for a new permission only when the project carries none yet.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Expo SDK 58 (docs.expo.dev/versions/v58.0.0), and the macOS Apple asks for with that Xcode. */
const NEEDS = { node: [22, 13], macos: [26, 2], xcode: [26, 4] };

const ask = (command, ...args) => {
  const { status, stdout, stderr } = spawnSync(command, args, { encoding: 'utf8' });
  return { ok: status === 0, says: `${stdout ?? ''}${stderr ?? ''}`.trim() };
};
const version = (text) => (text.match(/\d+(?:\.\d+)*/)?.[0] ?? '0').split('.').map(Number);
const atLeast = ([major, minor = 0], [m, n]) => major > m || (major === m && minor >= n);

/** The iPhones this Mac sees, as Xcode's own tool says it; null when it does not say, and then nothing is held against it. */
const phones = () => {
  const file = join(tmpdir(), `iphones-${process.pid}.json`);
  ask('xcrun', 'devicectl', 'list', 'devices', '--timeout', '10', '--json-output', file);
  try {
    const { devices } = JSON.parse(readFileSync(file, 'utf8')).result;
    return devices.filter(({ hardwareProperties: is }) => is.platform === 'iOS' && is.reality !== 'simulated');
  } catch {
    return null;
  } finally {
    rmSync(file, { force: true });
  }
};
let seen = null;

/** What has to be there, in order. Each says how to get it. */
const STEPS = [
  {
    ready: () => process.platform === 'darwin',
    todo: ['Cette commande se lance sur le Mac.', 'Sur Windows, l’app s’ouvre dans Expo Go : npx expo start'],
  },
  {
    ready: () => atLeast(version(process.version), NEEDS.node),
    todo: [`Node est trop ancien (${process.version}). Mettez-le à jour :`, '  brew upgrade node'],
  },
  {
    ready: () => atLeast(version(ask('sw_vers', '-productVersion').says), NEEDS.macos),
    todo: ['Le Mac doit être en macOS 26.2 ou plus récent, pour la version de Xcode qu’il faut.', '  Réglages Système → Général → Mise à jour de logiciels'],
  },
  {
    ready: () => ask('ls', '-d', '/Applications/Xcode.app').ok,
    todo: ['Il manque Xcode. Il est gratuit, dans l’App Store du Mac (cherchez « Xcode »).', 'Une fois installé, ouvrez-le une fois : il finit de s’installer. Cochez « iOS » s’il demande.'],
  },
  {
    // Fresh from the App Store, the command line still looks at Apple's smaller tools.
    ready: () => ask('xcode-select', '-p').says.includes('Xcode'),
    todo: ['Dites au Mac d’utiliser Xcode (il demande votre mot de passe) :', '  sudo xcode-select -s /Applications/Xcode.app/Contents/Developer'],
  },
  {
    ready: () => ask('xcodebuild', '-license', 'check').ok,
    todo: ['Acceptez les conditions de Xcode (il demande votre mot de passe) :', '  sudo xcodebuild -license accept'],
  },
  {
    ready: () => atLeast(version(ask('xcodebuild', '-version').says), NEEDS.xcode),
    todo: ['Xcode est trop ancien : il faut la version 26.4 ou plus récente.', '  App Store → Mises à jour → Xcode'],
  },
  {
    ready: () => ask('pod', '--version').ok,
    todo: ['Il manque CocoaPods :', '  brew install cocoapods'],
  },
  {
    ready: () => /"Apple Develop/.test(ask('security', 'find-identity', '-v', '-p', 'codesigning').says),
    todo: [
      'Xcode ne connaît pas encore votre compte Apple.',
      '  1. Xcode → Settings → Apple Accounts → + : connectez-vous.',
      '  2. Au même endroit : Manage Certificates… → + → Apple Development.',
    ],
  },
  {
    ready: () => (seen = phones())?.length !== 0,
    todo: [
      'Le Mac ne voit pas l’iPhone.',
      '  1. Branchez-le avec son câble et déverrouillez-le.',
      '  2. S’il demande « Se fier à cet ordinateur ? », répondez Se fier.',
      '  3. Xcode → Open Developer Tool → Device Hub (ou Window → Devices) : choisissez l’iPhone, et Pair s’il le propose.',
    ],
  },
  {
    ready: () => !(seen?.length === 1 && seen[0].deviceProperties?.developerModeStatus === 'disabled'),
    todo: [
      'Il reste à activer le mode développeur, sur l’iPhone :',
      '  Réglages → Confidentialité et sécurité → tout en bas, Mode développeur.',
      '  Il redémarre. Déverrouillez-le, puis touchez Activer.',
    ],
  },
];

for (const { ready, todo } of STEPS) {
  if (ready()) continue;
  console.log(`\n${todo.join('\n')}\n\nPuis relancez : npm run iphone\n`);
  process.exit(1);
}

console.log(`
Tout est prêt. Laissez l’iPhone branché et déverrouillé.
Si une liste s’affiche, choisissez votre iPhone. La première fois prend du temps : c’est normal.
Si le Mac demande l’accès au trousseau : le mot de passe du Mac, puis « Toujours autoriser ».
`);

const env = { ...process.env, APP_ENV: 'production', IOS_FREE_TEAM: '1', EXPO_NO_GIT_STATUS: '1' };
const run = (...args) => spawnSync('npx', ['expo', ...args], { stdio: 'inherit', env }).status === 0;
// The only phone there, ready: no list to choose from.
const [only] = seen?.length === 1 ? seen : [];
const ready = only?.connectionProperties?.pairingState === 'paired' && only.connectionProperties.tunnelState !== 'unavailable';
const device = ready && only.hardwareProperties.udid ? ['--device', only.hardwareProperties.udid] : ['--device'];
const done = run('prebuild', '--platform', 'ios', '--clean') && run('run:ios', ...device, '--configuration', 'Release');

// The first time, the app is on the phone and iOS will not open it: Expo reports a failure, and it is this.
console.log(
  done
    ? '\nC’est installé. L’app marche sans le Mac, pendant 7 jours. Ensuite, relancez : npm run iphone\n'
    : '\nSi l’icône est sur l’iPhone mais ne s’ouvre pas :\n  Réglages → Général → VPN et gestion de l’appareil → votre adresse e-mail → Faire confiance.\nSinon, copiez les dernières lignes en rouge ci-dessus : elles disent ce qui bloque.\n',
);
process.exit(done ? 0 : 1);
