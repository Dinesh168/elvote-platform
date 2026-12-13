/**
 * Build variants (spec live-demo D5, D9, D10). Without APP_VARIANT the config is app.json unchanged.
 * APP_VARIANT=demo: the demo app for demo.champn.in —
 *  - own Android package and the owner's EAS project (EAS_PROJECT_ID, set in eas.json),
 *  - Firebase + Google sign-in (google-services.json from Firebase project elvote-max; kept out of git — on EAS it
 *    comes from the file variable GOOGLE_SERVICES_JSON),
 *  - EAS Update on the Expo Go runtime, so the same app also opens in Expo Go on an iPhone.
 */
import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const base = config as ExpoConfig;
  const variant = process.env.APP_VARIANT;
  if (variant !== 'demo' && variant !== 'production') return base;
  // APP_VARIANT=production (spec production-release O2/O3): the released "ElVote Max" app, id in.champn.elvotemax,
  // API electiontoday.co.in (was elvote-max.champn.in until 2026-12-06); Firebase files from the EAS environment "production" (local fallback *.prod.* files, not in git).
  const prod = variant === 'production';
  // Owner 2026-11-28: store app is "ElVote", Android package com.akamit.elvotemax (Play upload).
  // iOS keeps in.champn.elvotemax until its Firebase iOS app + App Store record exist for the new id.
  const appId = prod ? 'in.champn.elvotemax' : 'in.champn.elvote.demo';
  // ANDROID_ID_OVERRIDE: only for `eas credentials` on an older package (e.g. copying its keystore); never set for builds.
  const androidId = process.env.ANDROID_ID_OVERRIDE || (prod ? 'com.akamit.elvotemax' : appId);
  const projectId = process.env.EAS_PROJECT_ID;
  return {
    ...base,
    name: prod ? 'ElVote' : 'ElVote Demo',
    slug: base.slug,
    android: {
      ...base.android,
      package: androidId,
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? (prod ? './google-services.prod.json' : './google-services.json'),
    },
    // iPhone: own bundle id; Firebase iOS config from the EAS file variable GOOGLE_SERVICE_INFO_PLIST
    // (GoogleService-Info.plist of the iOS app registered in Firebase project elvote-max; not in git).
    ios: {
      ...base.ios,
      bundleIdentifier: appId,
      googleServicesFile:
        process.env.GOOGLE_SERVICE_INFO_PLIST ?? (prod ? './GoogleService-Info.prod.plist' : './GoogleService-Info.plist'),
      infoPlist: { ...(base.ios?.infoPlist ?? {}), ITSAppUsesNonExemptEncryption: false },
      // spec apple-sign-in O1: Sign in with Apple capability (App Store 4.8 — required next to Google sign-in).
      usesAppleSignIn: true,
    },
    plugins: [...(base.plugins ?? []), ['@react-native-firebase/app', { ios: { disableSPM: true } }], '@react-native-firebase/auth', '@react-native-google-signin/google-signin', 'expo-apple-authentication', './plugins/with-rnfirebase-disable-spm'],
    // Expo Go can open an update only when its runtime is the SDK version.
    runtimeVersion: { policy: 'sdkVersion' },
    ...(projectId ? { updates: { url: `https://u.expo.dev/${projectId}` } } : {}),
    extra: {
      ...base.extra,
      eas: { projectId },
    },
  };
};
