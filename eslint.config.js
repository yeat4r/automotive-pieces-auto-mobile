// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'e2e/*', 'scripts/*', '.expo/*'],
  },
  {
    // Their tools are a package of their own, installed only where they run.
    files: ['tests/iphone/**'],
    rules: { 'import/no-unresolved': 'off' },
  },
]);
