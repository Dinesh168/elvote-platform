/** TC-I11-2.. (docs/test-cases/dec06-fixes.md): app-side checks for the December 6 fixes. */
import fs from 'node:fs';
import path from 'node:path';
import { i18n } from '@/i18n';
import { menuItems, webNav } from '@/features/shell/menu';
import { sumStats, type BoothStatRow } from './logic';

const row = (no: number, volIds: string[]) => ({ no, total: 10, volunteers: volIds.length, volIds } as unknown as BoothStatRow);
const src = (p: string) => fs.readFileSync(path.join(__dirname, '../../..', p), 'utf8');

describe('I11 volunteer count', () => {
  it('TC-I11-2 a volunteer with several booths is counted once', () => {
    const t = sumStats([row(1, ['a', 'b']), row(2, ['a']), row(3, ['a', 'c'])]);
    expect(t.volunteers).toBe(3); // a, b, c (was 5)
    expect(t.total).toBe(30);
  });
  it('TC-I11-3 Team shows the approved count and the volunteer total', () => {
    const team = src('src/app/admin/team.tsx');
    expect(team).toContain('approvedN ? ` (${approvedN})`');
    expect(team).toContain("t('admin.nVolunteers', { count: volN })");
  });
});

describe('I5 Reports in the side menu, not the bottom bar', () => {
  const t = i18n.t.bind(i18n);
  const has = { block: true, area: true };
  it('TC-I5-1 the side menu (phone) and website menu have Reports once; it follows the Reports switch', () => {
    expect(menuItems('admin', t, {}, has).map((i) => String(i.href))).toContain('/admin/reports');
    expect(menuItems('admin', t, { reports: false }, has).map((i) => String(i.href))).not.toContain('/admin/reports');
    const nav = webNav('admin', t, { features: {}, has }).map((n) => n.path);
    expect(nav.filter((p) => p === '/admin/reports')).toHaveLength(1);
  });
  it('TC-I5-2 the bottom bar no longer shows Reports', () => {
    const layout = src('src/app/admin/_layout.tsx');
    const line = layout.split(/\r?\n/).find((l) => l.includes('name="(reports)"'))!;
    expect(line).toContain('tabBarButton: () => null');
  });
});

describe('I3 / I2 search', () => {
  const t = i18n.t.bind(i18n);
  it('TC-I3-2 admin search page offers Mobile; volunteer page does not and has no tap', () => {
    const page = src('src/features/search/SearchVoter.tsx');
    expect(page).toContain("value: 'mobile' as const");
    expect(page).toContain('...(volunteer ? [] :');
    expect(page).toContain('disabled={volunteer}');
    expect(src('src/app/(tabs)/(home)/search.tsx')).toContain('<SearchVoterPage volunteer />');
    for (const k of ['byMobile', 'mobile', 'mobilePh', 'mobileShort']) expect(t(`asearch.${k}`)).not.toMatch(/^asearch\./);
  });
  it('TC-I2-2 volunteers have Search voter in their menu (follows the Search switch)', () => {
    const has = { block: true, area: true };
    expect(menuItems('volunteer', t, {}, has).map((i) => String(i.href))).toContain('/search');
    expect(menuItems('volunteer', t, { search: false }, has).map((i) => String(i.href))).not.toContain('/search');
  });
});
