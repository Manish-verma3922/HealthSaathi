// Jest resolver for Reanimated 4 / Worklets.
// - Worklets: use its JS build (same as react-native-worklets/jest/resolver.js).
// - Reanimated: use the JS version of `./initializers` only. The native one registers
//   handlers that JSReanimated (used under Jest) does not support, which makes even the
//   official `react-native-reanimated/mock` throw.
module.exports = (request, options) => {
  const { defaultResolver } = options;
  const withoutNative = () =>
    defaultResolver(request, { ...options, extensions: options.extensions?.filter((ext) => !ext.includes("native")) });

  if (options.basedir.includes("react-native-worklets") || request.includes("react-native-worklets")) {
    return withoutNative();
  }
  if (options.basedir.includes("react-native-reanimated") && /(^|\/)initializers$/.test(request)) {
    return withoutNative();
  }
  return defaultResolver(request, options);
};
