/* global __dirname */
const path = require('node:path');

const here = '<rootDir>/tests/iphone';

/** Run with `npm run test:iphone`. What it is for is said in setup.js. */
const phone = (version) => ({
  displayName: `iOS ${Math.floor(Number(version))}`,
  globals: { IPHONE: version },
  rootDir: path.resolve(__dirname, '../..'),
  roots: [here],
  preset: './tests/iphone/node_modules/jest-expo/ios/jest-preset.js',
  resolver: `${here}/resolver.js`,
  setupFiles: [`${here}/setup.js`],
  testMatch: [`${here}/*.test.js`],
  // expo-router's own test kit, in the app's node_modules, looks for the tools that are only here.
  modulePaths: [`${here}/node_modules`],
  moduleNameMapper: { '^@/assets/(.*)$': '<rootDir>/assets/$1', '^@/(.*)$': '<rootDir>/src/$1' },
});

module.exports = {
  // Two roads through the app: with 26 the system's own tab bar and its glass, with 18 the bar we draw.
  projects: [phone('26.1'), phone('18.4')],
  testTimeout: 30_000,
  // The app keeps listening — to the network, to the clock — after a test has seen what it came for.
  forceExit: true,
};
