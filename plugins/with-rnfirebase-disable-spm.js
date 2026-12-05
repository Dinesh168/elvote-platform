/**
 * iOS settings react-native-firebase needs (Firebase build variants only, see app.config.ts):
 *  - Podfile.properties.json (same as expo-build-properties):
 *    - ios.useFrameworks = static: the Swift pod FirebaseAuth imports FirebaseAuthInterop / FirebaseAppCheckInterop,
 *      which only works as (static) frameworks.
 *    - ios.buildReactNativeFromSource = true: precompiled React Native and use_frameworks do not mix reliably.
 *  - AppDelegate.swift: `FirebaseApp.configure()` at the start of didFinishLaunching. The react-native-firebase plugin
 *    cannot find its insertion point in the Expo SDK 58 AppDelegate (no `self.moduleName` / `startReactNative(`), so it
 *    skips it and the app fails with "No Firebase App '[DEFAULT]' has been created". Added here only when missing.
 * Firebase itself comes from CocoaPods, not SPM: `"@react-native-firebase/app", { ios: { disableSPM: true } }` in app.config.ts.
 */
const { withPodfileProperties, withAppDelegate } = require('expo/config-plugins');

const CONFIGURE = 'FirebaseApp.configure()';

function addFirebaseConfigure(src) {
  let out = src;
  if (!/^\s*import\s+FirebaseCore\s*$/m.test(out)) {
    const firstImport = out.search(/^[ \t]*(internal\s+)?import\b/m);
    out = firstImport === -1 ? `import FirebaseCore\n${out}` : `${out.slice(0, firstImport)}import FirebaseCore\n${out.slice(firstImport)}`;
  }
  if (out.includes(CONFIGURE)) return out;
  const anchor = /didFinishLaunchingWithOptions[^{]*\{\n/;
  const m = anchor.exec(out);
  if (!m) throw new Error('with-rnfirebase-ios: cannot find didFinishLaunchingWithOptions in AppDelegate.swift');
  const at = m.index + m[0].length;
  return `${out.slice(0, at)}    // @generated with-rnfirebase-ios: start Firebase before React Native\n    ${CONFIGURE}\n${out.slice(at)}`;
}

module.exports = function withRNFirebaseIos(config) {
  config = withPodfileProperties(config, (cfg) => {
    cfg.modResults['ios.useFrameworks'] = 'static';
    cfg.modResults['ios.buildReactNativeFromSource'] = 'true';
    return cfg;
  });
  return withAppDelegate(config, (cfg) => {
    if (cfg.modResults.language !== 'swift') return cfg;
    cfg.modResults.contents = addFirebaseConfigure(cfg.modResults.contents);
    return cfg;
  });
};

module.exports.addFirebaseConfigure = addFirebaseConfigure;
