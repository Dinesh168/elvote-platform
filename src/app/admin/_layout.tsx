import { Tabs } from 'expo-router';
import { SuperAdminStrip } from '@/features/shell/SuperAdminStrip';
import { useTranslation } from 'react-i18next';
import { useTabBarStyle } from '@/features/shell/tabBar';
import { Icon } from '@/design/components';
import { colors, fonts } from '@/design/tokens';
import { useWide } from '@/design/layout';
import { useGuard } from '@/features/session/Guard';
import { useSyncEngine } from '@/features/sync/engine';
import { useActiveMembership, useSession } from '@/stores/session';
import { AppShell, type NavItem } from '@/features/shell/AppShell';
import { webNav } from '@/features/shell/menu';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '@/api/adminApi';
import { useEffect } from 'react';
import { useAdminPolling } from '@/features/pollingDay/adminHooks';
import { AdminLiveBanner } from '@/features/pollingDay/AdminLiveBanner';
import { registerPush } from '@/features/pollingDay/push';
import { markTabPress } from '@/features/shell/navHistory';

const ICONS: Record<string, [string, string]> = {
  dashboard: ['stats-chart', 'stats-chart-outline'],
  reports: ['grid', 'grid-outline'],
  pollday: ['checkbox', 'checkbox-outline'],
  trend: ['trending-up', 'trending-up-outline'],
  map: ['map', 'map-outline'],
  team: ['people', 'people-outline'],
  tasks: ['flag', 'flag-outline'],
  more: ['ellipsis-horizontal-circle', 'ellipsis-horizontal-circle-outline'],
};

/** Admin app (D18): 5 tabs; Polling day, Zones, Branding live under More. */
export default function AdminLayout() {
  const { t, i18n } = useTranslation();
  // spec flow-fixes O2: the bottom menu clears the phone's home bar / buttons / browser toolbar.
  const bar = useTabBarStyle();
  const pa = i18n.language === 'pa';
  const hi = i18n.language === 'hi';
  const guard = useGuard('admin');
  const wide = useWide();
  const m = useActiveMembership();
  useSyncEngine(); // sync mode set by the super-admin (spec sync-modes S3)
  const pd = useAdminPolling(); // polling day: alerts badge (spec polling-day A1)
  useEffect(() => { if (m?.role === 'admin') void registerPush(); }, [m?.id, m?.role]);
  const f = { map: m?.features?.map !== false, tasks: m?.features?.tasks !== false, poll: m?.features?.poll !== false, zones: m?.features?.zones !== false, reports: m?.features?.reports !== false, trend: m?.features?.trend !== false, issues: m?.features?.issues !== false };
  // spec easy-redesign A5/A6: Poll day takes Trend's place in the tab bar when the super-admin turned it on.
  const pollTab = f.poll && !!m?.pollingDay;
  const me = useSession((s) => s.me);
  const adminAcs = (me?.memberships ?? []).filter((x) => x.role === 'admin' && x.status === 'approved').length;
  // Blocks / Areas items need the booth data (same query and key as the side menu).
  const bq = useQuery({ queryKey: ['bstats', m?.id ?? '', '', '', ''], queryFn: () => adminApi.boothStats(m?.id ?? '', {}), enabled: wide && m?.role === 'admin' && !!m?.id, staleTime: 5 * 60_000 });
  const has = { block: !!bq.data?.booths.some((b) => b.block), area: !!bq.data?.booths.some((b) => b.area) };
  if (guard) return guard;
  // spec web-house-task-ist W1: the website's left menu = the phone's tabs + side menu (one shared list).
  const nav: NavItem[] = [
    ...(adminAcs > 1 ? [{ path: '/admin/overview', label: t('overview.title'), icon: ['albums', 'albums-outline'] as [string, string] }] : []),
    ...webNav('admin', t, { features: m?.features, has, pollDay: !!pd.day, pollBadge: pd.unseen }),
  ];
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
        tabBarIcon: ({ focused, color }) => <Icon name={ICONS[route.name.replace(/[()]/g, '')]?.[focused ? 0 : 1] ?? 'ellipse'} size={26} color={color} />,
      })}
    >
      {/* spec usability-r2 U2: Dashboard and More are page stacks (booth, surnames, zones, banner… open on top). */}
      {/* spec easy-redesign: Dashboard · Reports · Map · Poll day (or Trend) · Team; the rest lives in the ☰ menu. */}
      <Tabs.Screen name="(dashboard)" options={{ title: t('admin.tabs.dashboard') }} />
      {/* spec dec06-fixes I5: Reports left the bottom bar; it opens from the side menu (☰) */}
      <Tabs.Screen name="(reports)" options={{ title: t('easy.reports'), tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }} />
      <Tabs.Screen name="map" options={{ title: t('admin.tabs.map'), href: f.map ? undefined : null }} />
      {/* spec nav-places P1: Trend right after Map, also on polling day. */}
      <Tabs.Screen name="(trend)" options={{ title: t('trend.title'), href: f.trend ? undefined : null }} />
      <Tabs.Screen name="(pollday)" options={{ title: t('easy.pollDay'), href: pollTab ? undefined : null }} />
      <Tabs.Screen name="team" options={{ title: t('admin.tabs.team') }} />
      {/* spec admin-fixes-r1 A2/A4: no button in the tab bar, but the pages stay reachable from the ☰ menu. `href: null`
          made every page of these stacks unreachable (Win plan, Zone setup, Trend, Settings… did nothing). */}
      <Tabs.Screen name="tasks" options={{ title: t('admin.tabs.tasks'), tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }} />
      <Tabs.Screen name="(more)" options={{ title: t('admin.tabs.more'), tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }} />
      {/* spec message-one-page R1/N1: one Message page and Needs you today, outside the tab stacks (Back returns to where they were opened). */}
      <Tabs.Screen name="message" options={{ title: t('tmsg.title'), tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }} />
      <Tabs.Screen name="needs" options={{ title: t('side.needs'), tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }} />
      {/* spec dec06-fixes I1b: one task's page */}
      <Tabs.Screen name="task" options={{ title: t('admin.tabs.tasks'), tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }} />
    </Tabs>
  );
  // Phones: a "polling day is live" strip above every admin screen (opens the polling-day page).
  const body = (
    <>
      <SuperAdminStrip />
      {tabs}
    </>
  );
  return wide ? <AppShell items={nav} mode="admin">{body}</AppShell> : <AdminLiveBanner>{body}</AdminLiveBanner>;
}
