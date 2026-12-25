const animations = require('react-native-reanimated/jest/resolver');
const phone = require('@react-native/jest-preset/jest/resolver.js');

/** Reanimated and React Native each say how their files are found in a test, and Jest takes one answer: one inside the other. */
module.exports = (request, options) =>
  phone(request, { ...options, defaultResolver: (name, how) => animations(name, { ...how, defaultResolver: options.defaultResolver }) });
