/**
 * Runs the iPhone widgets the way an iPhone does, without one.
 *
 * iOS keeps each widget's function as text and runs it on its own, in a
 * bare JavaScript engine that knows only SwiftUI's tags: a constant used
 * from outside the function, a stray type annotation or a name the engine
 * lacks shows up as an empty tile on the customer's home screen and nowhere
 * else. So this takes the text the app's own compiler makes of each widget,
 * gives it to the very runtime expo-widgets ships into the build, and draws
 * every size, language, state and tint. It fails on an exception, on a tag
 * or modifier iOS does not have, and on anything that is not plain data.
 *
 *   node --import tsx scripts/check-widgets.mjs            the check
 *   node --import tsx scripts/check-widgets.mjs trees.json …and the trees it drew
 *
 * It proves the widgets draw; it cannot show how. Apple's own layout is only
 * on a Mac or an iPhone.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';

import { translator } from '../src/i18n/translate.ts';
import { carFace, orderFace, quickFace } from '../src/lib/widget-faces.ts';

const root = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(root, 'package.json'));
const lib = path.dirname(require.resolve('expo-widgets/package.json'));
const ui = path.dirname(require.resolve('@expo/ui/package.json'));

const bundle = path.join(lib, 'bundle/build/ExpoWidgets.bundle');
if (!existsSync(bundle)) {
  const built = spawnSync(process.execPath, [path.join(lib, 'scripts/build-bundle.mjs')], { cwd: root, encoding: 'utf8' });
  if (!existsSync(bundle)) throw new Error(`the widget runtime did not build:\n${built.stdout}\n${built.stderr}`);
}
const runtime = readFileSync(bundle, 'utf8');
const native = readFileSync(path.join(lib, 'ios/Widgets/ViewRenderer.swift'), 'utf8');
const TAGS = new Set([...native.matchAll(/case "([A-Za-z.]+)":/g)].map((m) => m[1]).filter((t) => t !== 'RedBoxView'));
const MODIFIERS = new Set(
  [path.join(ui, 'ios/Modifiers/ViewModifierRegistry.swift'), path.join(lib, 'ios/Widgets/WidgetModifiers.swift')].flatMap((f) =>
    [...readFileSync(f, 'utf8').matchAll(/register\(\s*"([A-Za-z0-9]+)"/g)].map((m) => m[1]),
  ),
);

/** The text the app hands iOS for the widget exported as `name`. */
async function layoutOf(file, name, dev) {
  const { transform } = require('@expo/metro-config/babel-transformer');
  const generate = require('@babel/generator').default;
  const filename = path.join(root, file);
  const { ast } = await transform({
    filename,
    src: readFileSync(filename, 'utf8'),
    options: { dev, minify: false, platform: 'ios', type: 'module', projectRoot: root, enableBabelRCLookup: true, enableBabelRuntime: true, hot: false, publicPath: '/', experimentalImportSupport: true, customTransformOptions: { __proto__: null, engine: 'hermes', reactCompiler: 'true' } },
  });
  const code = generate(ast).code;
  const at = code.indexOf(`${name} = \``);
  if (at < 0) throw new Error(`${file}: ${name} was not turned into text — is 'widget' its first line?`);
  const start = code.indexOf('`', at);
  let end = start + 1;
  while (code[end] !== '`' || code[end - 1] === '\\') end++;
  return vm.runInNewContext(code.slice(start, end + 1));
}

const now = new Date('2026-12-22T16:00:00Z');
const vehicle = { makeId: 'a', makeName: 'BMW', makeSlug: 'bmw', modelId: 'b', modelName: 'Série 1 (E87)', modelSlug: 's1', engineId: 'e1', engineName: '116i' };
const care = { mileageKm: 142300, oilChangeKm: 136000, oilIntervalKm: 10000, inspectionDue: '2027-01-14', insuranceDue: '2027-05-01' };
const orders = [{ ref: 'CMD-1044', placedAt: '2026-12-21T09:00:00Z' }];
const state = (o) => ({ 'CMD-1044': { status: 'SHIPPED', method: 'DELIVERY', estimate: { from: '2026-12-23', to: '2026-12-23', window: null }, late: false, since: '2026-12-22T09:00:00Z', seenAt: '2026-12-22T15:30:00Z', ...o } });

const HOME = ['systemSmall', 'systemMedium'];
const LOCK = ['accessoryRectangular'];
const WIDGETS = [
  {
    file: 'src/widgets/ios/order.tsx', name: 'OrderWidgetIOS', families: [...HOME, ...LOCK, 'accessoryCircular', 'accessoryInline'],
    faces: (t, locale) => ({
      shipped: orderFace({ orders, live: state({}), t, locale, now }),
      pending: orderFace({ orders, live: state({ status: 'PENDING', estimate: null }), t, locale, now }),
      late: orderFace({ orders, live: state({ late: true }), t, locale, now }),
      delivered: orderFace({ orders, live: state({ status: 'DELIVERED' }), t, locale, now }),
      none: orderFace({ orders: [], live: {}, t, locale, now }),
    }),
  },
  {
    file: 'src/widgets/ios/car.tsx', name: 'CarWidgetIOS', families: [...HOME, ...LOCK, 'accessoryCircular'],
    faces: (t, locale) => ({
      full: carFace({ vehicle, care, t, locale, now }),
      late: carFace({ vehicle, care: { ...care, inspectionDue: '2026-12-10' }, t, locale, now }),
      bare: carFace({ vehicle, t, locale, now }),
      none: carFace({ vehicle: null, t, locale, now }),
    }),
  },
  { file: 'src/widgets/ios/quick.tsx', name: 'QuickWidgetIOS', families: HOME, faces: (t, locale) => ({ always: quickFace(t, locale), car: quickFace(t, locale, true) }) },
  {
    file: 'src/widgets/ios/board.tsx', name: 'BoardWidgetIOS', families: ['systemLarge'],
    faces: (t, locale) => {
      const order = (o) => orderFace({ orders, live: state(o), t, locale, now });
      const car = (c) => carFace({ vehicle, care: c, t, locale, now });
      const quick = quickFace(t, locale, true);
      return {
        full: { order: order({}), car: car({ ...care, mileageAt: '2026-10-01T09:00:00Z' }), quick },
        range: { order: order({ estimate: { from: '2026-12-28', to: '2026-12-30', window: null } }), car: car({ ...care, inspectionDue: '2026-12-10' }), quick },
        still: { order: orderFace({ orders: [], live: {}, t, locale, now }), car: car(care), quick },
        empty: { order: orderFace({ orders: [], live: {}, t, locale, now }), car: carFace({ vehicle: null, t, locale, now }), quick: quickFace(t, locale) },
      };
    },
  },
];

const problems = [];
const trees = {};
let drawn = 0;

function inspect(node, where) {
  if (node === null || node === undefined || node === false || node === '') return;
  if (typeof node === 'string' || typeof node === 'number') return;
  if (Array.isArray(node)) return node.forEach((n) => inspect(n, where));
  if (!TAGS.has(node.type)) problems.push(`${where}: iOS has no "${node.type}"`);
  for (const m of node.props?.modifiers ?? []) if (!MODIFIERS.has(m.$type)) problems.push(`${where}: iOS has no modifier "${m.$type}"`);
  for (const [key, value] of Object.entries(node.props ?? {})) if (key === 'children' || (value && typeof value === 'object' && 'type' in value && 'props' in value)) inspect(value, where);
}

for (const dev of [false, true]) {
  for (const w of WIDGETS) {
    const layout = await layoutOf(w.file, w.name, dev);
    // Its own engine each time, as on the phone: no console, no require, no React.
    const context = vm.createContext({});
    vm.runInContext(runtime, context);
    context.__layout = vm.runInContext(`(${layout})`, context);
    vm.runInContext('globalThis.__expoWidgetLayout = __layout', context);
    for (const locale of ['fr', 'en', 'ar']) {
      for (const [name, face] of Object.entries(w.faces(translator(locale), locale))) {
        for (const widgetFamily of w.families) {
          const modes = widgetFamily.startsWith('accessory') ? [['vibrant', 'light']] : [['fullColor', 'light'], ['fullColor', 'dark'], ['accented', 'light']];
          for (const [widgetRenderingMode, colorScheme] of modes) {
            const where = `${w.name} ${name} ${widgetFamily} ${widgetRenderingMode}${colorScheme === 'dark' ? ' dark' : ''} ${locale}${dev ? ' (dev)' : ''}`;
            try {
              const env = { timestamp: now.getTime(), widgetFamily, colorScheme, widgetRenderingMode, showsContainerBackground: true };
              context.__args = JSON.stringify([face, env]);
              const tree = JSON.parse(vm.runInContext('JSON.stringify(__expoWidgetRender(...JSON.parse(__args)))', context));
              inspect(tree, where);
              if (!dev) trees[where] = tree;
              drawn++;
            } catch (error) {
              problems.push(`${where}: ${error.message}`);
            }
          }
        }
      }
    }
  }
}

if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(trees));
if (problems.length) {
  console.error([...new Set(problems)].join('\n'));
  process.exit(1);
}
console.log(`iPhone widgets: ${drawn} drawings, no problem.`);
