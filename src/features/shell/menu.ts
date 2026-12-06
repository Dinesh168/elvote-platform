/**
 * One list of the role's pages (spec web-house-task-ist W1/W2): the phone side menu (SideMenu) and the website's left menu
 * (AppShell, via webNav) are both built from it, so the phone and the website always offer the same options.
 */
import type { Href } from 'expo-router';
import type { TFunction } from 'i18next';
import { colors } from '@/design/tokens';
import type { NavItem } from './AppShell';
import type { FeatureKey } from '@/stores/session';

// spec feature-switches F2: an item shows only when all its features are on for this person.
export type Item = { href: Href; label: string; icon: string; color: string; feature?: FeatureKey | FeatureKey[]; needs?: 'block' | 'area' };
export type Section = { title: string; items: Item[] };

export function sections(role: 'admin' | 'volunteer', t: TFunction): Section[] {
  if (role === 'admin') {
    // spec admin-fixes-r1 A1–A5: Search voter and Zones · areas · booths added; Quiet volunteers and Map removed (Map is a
    // tab; quiet volunteers are on the Dashboard); Zones renamed Zone setup; Sign out at the bottom.
    return [
      { title: t('side.today'), items: [
        { href: '/admin/dashboard', label: t('admin.tabs.dashboard'), icon: 'speedometer', color: colors.accent },
        // spec message-one-page N1: moved off the dashboard; the badge counts booths with nobody out today + quiet volunteers.
        { href: '/admin/needs', label: t('side.needs'), icon: 'notifications', color: colors.danger, feature: 'needs' },
        { href: '/admin/search', label: t('side.search'), icon: 'search', color: colors.accent, feature: 'search' },
        // spec nav-places P2: one item per place kind, all open the same page with that kind selected.
        { href: '/admin/booths-all?by=zone', label: t('places.zones'), icon: 'location', color: colors.success, feature: 'places' },
        { href: '/admin/booths-all?by=block', label: t('places.blocks'), icon: 'grid', color: colors.success, needs: 'block', feature: 'places' },
        { href: '/admin/booths-all?by=area', label: t('places.areas'), icon: 'layers', color: colors.success, needs: 'area', feature: 'places' },
        { href: '/admin/booths-all?by=booth', label: t('places.booths'), icon: 'business', color: colors.success, feature: 'places' },
        { href: '/admin/team', label: t('admin.tabs.team'), icon: 'people', color: colors.success },
        { href: '/admin/tasks', label: t('admin.tabs.tasks'), icon: 'flag', color: colors.iconTask, feature: 'tasks' },
        { href: '/admin/issues', label: t('side.issues'), icon: 'alert-circle', color: colors.warning, feature: 'issues' },
        { href: '/admin/calendar', label: t('events.title'), icon: 'calendar', color: colors.iconTask, feature: 'meetings' },
      ] },
      { title: t('side.win'), items: [
        // spec dec06-fixes I5: Reports moved here from the bottom bar
        { href: '/admin/reports', label: t('easy.reports'), icon: 'grid', color: colors.accent, feature: 'reports' },
        { href: '/admin/win-plan', label: t('win.title'), icon: 'trophy', color: colors.success, feature: 'winPlan' },
        { href: '/admin/trend', label: t('trend.title'), icon: 'trending-up', color: colors.warning, feature: 'trend' },
        { href: '/admin/surnames', label: t('asur.title'), icon: 'people-circle', color: colors.iconGender, feature: 'surnames' },
      ] },
      { title: t('side.polling'), items: [
        { href: '/admin/polling', label: t('pd.title'), icon: 'navigate', color: colors.danger, feature: 'poll' },
        { href: '/admin/poll', label: t('admin.poll'), icon: 'checkbox', color: colors.success, feature: 'poll' },
      ] },
      { title: t('side.setup'), items: [
        // spec dash-menu-text S1: Zone setup, Team QR and Banner are in Settings only.
        { href: '/admin/trace', label: t('trace.title'), icon: 'git-commit', color: colors.text, feature: 'trace' },
      ] },
      // spec profile-settings NV1: Account = Profile + Settings, last.
      { title: t('pp.account'), items: [
        { href: '/admin/profile', label: t('pp.title'), icon: 'person-circle', color: colors.accent },
        { href: '/admin/more', label: t('side.settings'), icon: 'settings', color: colors.textSecondary },
      ] },
    ];
  }
  return [
    { title: t('side.work'), items: [
      { href: '/home', label: t('tabs.home'), icon: 'home', color: colors.accent },
      { href: '/voters', label: t('tabs.voters'), icon: 'people', color: colors.success },
      // spec dec06-fixes I2: Search voter (whole assembly, view only)
      { href: '/search', label: t('side.search'), icon: 'search', color: colors.accent, feature: 'search' },
      { href: '/tasks', label: t('tasks.title'), icon: 'flag', color: colors.iconTask, feature: 'tasks' },
      { href: '/issues', label: t('side.issues'), icon: 'alert-circle', color: colors.warning, feature: 'issues' },
      // spec phones-meetings-search A5: no Calendar for volunteers (meetings are for admins only)
      { href: '/surnames', label: t('surnames.title'), icon: 'people-circle', color: colors.iconGender, feature: 'surnames' },
    ] },
    { title: t('side.polling'), items: [
      { href: '/poll', label: t('tabs.poll'), icon: 'checkbox', color: colors.success, feature: 'poll' },
      { href: '/call-list', label: t('call.row'), icon: 'call', color: colors.success, feature: ['poll', 'callList'] },
    ] },
    // spec profile-settings NV1: Account = Profile + Settings (language is in Settings).
    { title: t('pp.account'), items: [
      { href: '/me', label: t('tabs.me'), icon: 'person-circle', color: colors.accent },
      { href: '/settings', label: t('side.settings'), icon: 'settings', color: colors.textSecondary },
    ] },
  ];
}


type Features = Partial<Record<string, boolean>> | undefined;

/** spec feature-switches F2: every feature of the item is on (missing = on), and its place data exists. */
export const itemOn = (i: Item, features: Features, has: { block: boolean; area: boolean }) =>
  (!i.feature || (Array.isArray(i.feature) ? i.feature : [i.feature]).every((k) => features?.[k] !== false)) && (!i.needs || has[i.needs]);

/** The side-menu items that apply to this team (switched-off features and missing block / area data left out). */
export function menuItems(role: 'admin' | 'volunteer', t: TFunction, features: Features, has: { block: boolean; area: boolean }): Item[] {
  const on = (i: Item) => itemOn(i, features, has);
  return sections(role, t).flatMap((sec) => sec.items).filter(on);
}

/**
 * The website's left menu: for admins the phone's bottom tabs (Dashboard, Map; Polling day when it is on) first,
 * then every side-menu item; for volunteers the side-menu items. Same labels and order as on the phone.
 */
export function webNav(role: 'admin' | 'volunteer', t: TFunction, o: { features: Features; has: { block: boolean; area: boolean }; pollDay?: boolean; pollBadge?: number; needs?: number }): NavItem[] {
  const icon = (n: string): [string, string] => [n, `${n}-outline`];
  const off = (k: string) => o.features?.[k] === false;
  const tabs: NavItem[] = role === 'admin' ? [
    { path: '/admin/dashboard', label: t('admin.tabs.dashboard'), icon: icon('stats-chart'), also: ['/admin/booth', '/admin/roll', '/admin/place'] },
    ...(off('map') ? [] : [{ path: '/admin/map', label: t('admin.tabs.map'), icon: icon('map') }]),
  ] : [];
  const side: NavItem[] = menuItems(role, t, o.features, o.has)
    .filter((i) => !tabs.some((x) => x.path === String(i.href)) && !(String(i.href) === '/admin/polling' && !o.pollDay))
    .map((i) => ({
      path: String(i.href), label: i.label, icon: icon(i.icon),
      ...(String(i.href) === '/admin/polling' && o.pollBadge ? { badge: o.pollBadge } : {}),
      ...(String(i.href) === '/admin/needs' && o.needs ? { badge: o.needs } : {}),
      ...(String(i.href) === '/admin/more' ? { also: ['/admin/banner', '/admin/team-qr', '/admin/zones'] } : {}),
      ...(String(i.href) === '/home' ? { also: ['/stats'] } : {}),
      ...(String(i.href) === '/voters' ? { also: ['/slip'] } : {}),
      ...(String(i.href) === '/poll' ? { also: ['/help'] } : {}),
    }));
  return [...tabs, ...side];
}
