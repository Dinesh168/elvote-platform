import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTabBarStyle } from '@/features/shell/tabBar';
import { Icon } from '@/design/components';
import { colors, fonts } from '@/design/tokens';
import { useWide } from '@/design/layout';
import { useGuard } from '@/features/session/Guard';
import { useSyncEngine } from '@/features/sync/engine';
import { useActiveMembership } from '@/stores/session';
import { AppShell, type NavItem } from '@/features/shell/AppShell';
import { webNav } from '@/features/shell/menu';
import { PollingGate } from '@/features/pollingDay/PollingGate';
import { listenPushReceived, registerPush } from '@/features/pollingDay/push';
import { refreshBooths } from '@/features/session/boothRefresh';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { queryClient } from '@/features/data';
import { UNREAD_KEY } from '@/features/notifications/Bell';
import { markTabPress } from '@/features/shell/navHistory';

const ICONS: Record<string, [string, string]> = {
  home: ['home', 'home-outline'],
  voters: ['people', 'people-outline'],
  poll: ['checkbox', 'checkbox-outline'],
  me: ['person-circle', 'person-circle-outline'],
};
/** Tab route "(home)" → icon key "home". */
const iconKey = (name: string) => name.replace(/[()]/g, '');

export default function TabsLayout() {
  const { t, i18n } = useTranslation();
  // spec flow-fixes O2: the bottom menu clears the phone's home bar / buttons / browser toolbar.
  const bar = useTabBarStyle();
  const pa = i18n.language === 'pa';
  const hi = i18n.language === 'hi';
  const guard = useGuard('volunteer');
  const wide = useWide();
  const m = useActiveMembership();
  // spec message-one-page R3: register this phone for team messages every time the app opens (after sign-out, reinstall, new phone).
  useEffect(() => { if (m?.id) void registerPush(); }, [m?.id]);
  // spec web-house-task-ist T2: coming back to the app reloads the task list and the 🔔 count (a new task may be waiting).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') { void queryClient.invalidateQueries({ queryKey: ['tasks'] }); void queryClient.invalidateQueries({ queryKey: UNREAD_KEY }); void refreshBooths(); }
    });
    return () => sub.remove();
  }, []);
  // spec admin-booths AB2: booths changed by the admin / provider → on open, on the push, and (above) back in the app.
  useEffect(() => {
    if (!m?.id) return undefined;
    void refreshBooths({ force: true });
    return listenPushReceived((type) => { if (type === 'booths_changed') void refreshBooths({ force: true }); });
  }, [m?.id]);
  useSyncEngine(); // sync mode set by the super-admin (spec sync-modes S3)
  const on = (k: 'poll' | 'tasks' | 'surnames') => m?.features?.[k] !== false;
  if (guard) return guard;
  // spec web-house-task-ist W2: the website's left menu = the phone's side menu (one shared list).
  const nav: NavItem[] = webNav('volunteer', t, { features: m?.features, has: { block: false, area: false } });
  const tabs = (
    <Tabs
      key={m?.id ?? 'none'}
      tabBar={wide ? () => null : undefined}
      backBehavior="history"
      screenListeners={{ tabPress: markTabPress }} // spec dec06-fixes I8: bottom-bar pages are roots (no Back)
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: { fontFamily: pa ? fonts.paSemibold : hi ? fonts.hiSemibold : fonts.medium, fontSize: 12, lineHeight: 16, marginTop: 2 },
        ...bar,
        tabBarIcon: ({ focused, color }) => <Icon name={ICONS[iconKey(route.name)]?.[focused ? 0 : 1] ?? 'ellipse'} size={26} color={color} />,
      })}
    >
      {/* spec usability-r2 U2: each tab is a page stack, so swipe / Android back return to the previous page. */}
      <Tabs.Screen name="(home)" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="(voters)" options={{ title: t('tabs.voters') }} />
      <Tabs.Screen name="(poll)" options={{ title: t('tabs.poll'), href: on('poll') ? undefined : null }} />
      <Tabs.Screen name="me" options={{ title: t('tabs.me') }} />
    </Tabs>
  );
  // Polling day (spec polling-day V1/V3): location required inside the window; away banner on every screen.
  return <PollingGate>{wide ? <AppShell items={nav} mode="volunteer">{tabs}</AppShell> : tabs}</PollingGate>;
}
