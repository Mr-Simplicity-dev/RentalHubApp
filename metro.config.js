const { getDefaultConfig } = require('expo/metro-config');

// React Native's community CLI prints a "your Metro config should extend
// '@react-native/metro-config'" warning based on this global flag. Expo's
// getDefaultConfig uses its own Metro fork (@expo/metro/metro-config) instead,
// so the flag is never set and the CLI emits a false positive. Setting it here
// reflects that this config IS the framework default config.
global.__REACT_NATIVE_METRO_CONFIG_LOADED = true;

/**
 * Metro configuration for RentalHub Mobile.
 * https://docs.expo.dev/guides/customizing-metro/
 *
 * @type {import('expo/metro-config').MetroConfig}
 */
const config = getDefaultConfig(__dirname);
const previousBlocks = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(previousBlocks) ? previousBlocks : previousBlocks ? [previousBlocks] : []),
  /[\\/](?:\.codex-tmp|\.release[^\\/]*)[\\/]/,
];

const previousResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolvedName = moduleName === 'event-target-shim/index' ? 'event-target-shim' : moduleName;
  if (previousResolveRequest) {
    return previousResolveRequest(context, resolvedName, platform);
  }
  return context.resolveRequest(context, resolvedName, platform);
};
module.exports = config;
