/** TC-W-1, TC-W-2, TC-H-1, TC-T-2 (docs/test-cases/web-house-task-ist.md). */
import fs from 'node:fs';
import path from 'node:path';
import { i18n } from '@/i18n';
import { menuItems, webNav } from './menu';

const t = i18n.t.bind(i18n);
const read = (p: string) => fs.readFileSync(path.join(__dirname, '../..', p), 'utf8');

describe('W the website offers the same options as the phone', () => {
  it('TC-W-1 admin: phone tabs + every side-menu item, in the same order', () => {
    const has = { block: true, area: true };
    const nav = webNav('admin', t, { features: {}, has, pollDay: true }).map((n) => n.path);
    for (const p of ['/admin/dashboard', '/admin/reports', '/admin/map', '/admin/needs', '/admin/search', '/admin/booths-all?by=zone', '/admin/booths-all?by=block',
      '/admin/booths-all?by=area', '/admin/booths-all?by=booth', '/admin/team', '/admin/tasks', '/admin/issues', '/admin/calendar', '/admin/win-plan', '/admin/trend',
      '/admin/surnames', '/admin/polling', '/admin/poll', '/admin/trace', '/admin/profile', '/admin/more']) expect(nav).toContain(p);
    const side = menuItems('admin', t, {}, has).map((i) => String(i.href));
    expect(nav.filter((p) => side.includes(p))).toEqual(side); // same order as the phone side menu
    expect(new Set(nav).size).toBe(nav.length); // nothing twice
  });

  it('TC-W-1b switched-off features and missing data are hidden on both', () => {
    const nav = webNav('admin', t, { features: { tasks: false, map: false }, has: { block: false, area: false } }).map((n) => n.path);
    expect(nav).not.toContain('/admin/tasks');
    expect(nav).not.toContain('/admin/map');
    expect(nav).not.toContain('/admin/booths-all?by=block');
    expect(nav).not.toContain('/admin/polling'); // no polling day set
  });

  // spec dec06-fixes I2: + Search voter after Voters
  // spec profile-settings NV1 (TC-PS-7): Account = Profile + Settings; no Language item (it is in Settings).
  it('TC-W-2 / TC-PS-7 volunteer: Home, Voters, Search, Tasks, Issues, Surnames, Poll, Call list, Profile, Settings', () => {
    const nav = webNav('volunteer', t, { features: {}, has: { block: false, area: false } }).map((n) => n.path);
    expect(nav).toEqual(['/home', '/voters', '/search', '/tasks', '/issues', '/surnames', '/poll', '/call-list', '/me', '/settings']);
    const admin = menuItems('admin', t, {}, { block: false, area: false }).map((i) => String(i.href));
    expect(admin.slice(-2)).toEqual(['/admin/profile', '/admin/more']);
  });

  it('TC-W-3 both layouts build the website menu from webNav', () => {
    expect(read('app/admin/_layout.tsx')).toContain("webNav('admin'");
    expect(read('app/(tabs)/_layout.tsx')).toContain("webNav('volunteer'");
  });
});

describe('H volunteer Home without house buttons', () => {
  it('TC-H-1 no "Go to a house" / "Open last house"; tip and spoken help do not mention them', () => {
    const home = read('app/(tabs)/(home)/home.tsx');
    expect(home).not.toContain("t('easy.goToHouse')");
    expect(home).not.toContain("t('easy.lastHouse'");
    expect(home).not.toContain('<Tips'); // owner: no tip card or button at the top of Home
    expect(t('tips.meet.title')).not.toMatch(/house/i);
    expect(t('easy.say.home')).not.toMatch(/blue button/i);
  });
});

describe('T2 tasks list stays fresh', () => {
  it('TC-T-2 reloads when opened, when a new notice arrives and when the app comes back', () => {
    expect(read('app/(tabs)/(home)/tasks.tsx')).toContain('useFocusEffect');
    expect(read('features/notifications/Bell.tsx')).toContain("invalidateQueries({ queryKey: ['tasks'] })");
    expect(read('app/(tabs)/_layout.tsx')).toContain('AppState');
  });
});
