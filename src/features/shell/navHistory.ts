import { router, useGlobalSearchParams, usePathname, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { create } from 'zustand';
import { BackHandler, Platform } from 'react-native';

/**
 * spec nav-back B1–B3: Back returns to the screen you came from, also across tabs (Map → booth page → Back = Map).
 * Each tab keeps its own page stack, so router.back() alone would pop the other tab's stack and land on its first page.
 * We remember the visited screens with their tab; Back goes to the previous one. Android's hardware Back does the same.
 */
type Entry = { path: string; params: Record<string, string>; tab: string; viaTab?: boolean };
// spec dec06-fixes I8: was this screen opened from the bottom bar (a root) or from another page (show Back)?
let lastTabPress = 0;
export const markTabPress = () => { lastTabPress = Date.now(); };
/** Bumped whenever the history changes, so screens can re-check cameFromPage. */
const useNavTick = create<{ n: number }>(() => ({ n: 0 }));
const history: Entry[] = [];
const MAX = 40;

/** The tab (route group) a screen lives in, e.g. ['admin','(dashboard)','booth'] → 'admin/(dashboard)'. */
const tabOf = (segments: string[]) => {
  const i = segments.findIndex((x) => x.startsWith('('));
  return i >= 0 ? segments.slice(0, i + 1).join('/') : segments.join('/');
};

export function useTrackHistory() {
  const path = usePathname();
  const segments = useSegments() as string[];
  const params = useGlobalSearchParams() as Record<string, string>;
  useEffect(() => {
    const e: Entry = { path, params: { ...params }, tab: tabOf(segments), viaTab: Date.now() - lastTabPress < 1500 };
    const last = history.at(-1);
    if (last && last.path === path) { history[history.length - 1] = { ...e, viaTab: last.viaTab }; return; }
    const prev = history.at(-2);
    if (prev && prev.path === path) history.pop(); // we came back
    else history.push(e);
    if (history.length > MAX) history.splice(0, history.length - MAX);
    useNavTick.setState((s) => ({ n: s.n + 1 }));
  }, [path, segments, params]);

  // Android hardware Back: same rule as the on-screen Back (sheets / dialogs handle their own back first).
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (history.length < 2) return false; // first screen: let Android close the app
      goBack();
      return true;
    });
    return () => sub.remove();
  }, []);
}

/** True when Back will leave this tab (the on-screen label then says just "Back"). */
export const backLeavesTab = () => {
  const cur = history.at(-1);
  const prev = history.at(-2);
  return !!cur && !!prev && cur.tab !== prev.tab;
};

export function goBack() {
  const cur = history.at(-1);
  const prev = history.at(-2);
  if (!prev || !cur) {
    if (router.canGoBack()) router.back();
    else router.replace('/');
    return;
  }
  if (prev.tab === cur.tab) {
    if (router.canGoBack()) router.back();
    else router.navigate({ pathname: prev.path as never, params: prev.params });
    return;
  }
  // Other tab: leave this tab's stack clean, then return to where the person came from.
  history.pop();
  if (router.canDismiss()) router.dismiss();
  router.navigate({ pathname: prev.path as never, params: prev.params });
}

/** spec dec06-fixes I8: Back with a page to go back to; otherwise the given fallback (never a blind jump to the Dashboard). */
export function goBackOr(fallback: string | (() => void)) {
  if (history.length >= 2) { goBack(); return; }
  if (typeof fallback === 'function') fallback();
  else router.replace(fallback as never);
}

/** spec dec06-fixes I8: this screen was opened from another page (not the bottom bar) and there is a page to go back to. */
export function cameFromPage(path: string) {
  const cur = history.at(-1);
  return history.length >= 2 && !!cur && cur.path === path && cur.viaTab === false;
}
export function useCameFromPage() {
  useNavTick((s) => s.n);
  return cameFromPage(usePathname());
}

/** Test hook. */
export const _history = history;
