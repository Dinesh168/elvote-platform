/** TC-I11-2.. (docs/test-cases/dec06-fixes.md): app-side checks for the December 6 fixes. */
import fs from 'node:fs';
import path from 'node:path';
import { i18n } from '@/i18n';
import { menuItems, webNav } from '@/features/shell/menu';
import { matchVoter, METRICS, shortcutCounts, SHORTCUT_FILTER, sumStats, type BoothStatRow } from './logic';
import type { Voter } from '@/api/types';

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
    expect(team).toContain("t('admin.nAdmins', { count: adminRows.length })"); // I11b: Volunteers and Admins apart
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

describe('I9 phones collected', () => {
  const t = i18n.t.bind(i18n);
  const v = (id: string, mobile?: string, phoneAdded?: boolean) => ({ id, booth: 1, house: '1', mobile, phoneAdded } as unknown as Voter);
  it('TC-I9-2 filter, volunteer shortcut and admin tile count only numbers the team added', () => {
    const vs = [v('1', '9876500001', true), v('2', '9876500002'), v('3')];
    expect(vs.filter((x) => matchVoter(x, { mobile: 'added' })).map((x) => x.id)).toEqual(['1']);
    expect(SHORTCUT_FILTER.phoneAdded).toEqual({ mobile: 'added' });
    expect(shortcutCounts(vs).phoneAdded).toBe(1);
    const tile = METRICS.find((m) => m.key === 'phonesAdded')!;
    expect(tile.group).toBe('phones');
    expect(tile.filter).toEqual({ mobile: 'added' });
    expect(tile.value({ phonesAdded: 7 } as BoothStatRow)).toBe(7);
    expect(sumStats([{ phonesAdded: 2 } as BoothStatRow, { phonesAdded: 3 } as BoothStatRow]).phonesAdded).toBe(5);
    expect(t('em.m.phonesAdded')).not.toMatch(/^em\./);
    expect(t('easy.phoneAdded')).not.toMatch(/^easy\./);
    expect(src('src/app/(tabs)/(home)/home.tsx')).toContain("tile('phoneAdded'");
  });
});

describe('I4 directions to the booth', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { directionsPlan, directionsUrl } = require('./Directions') as typeof import('./Directions');
  it('TC-I4-1 one booth opens Maps; several ask which; none located → nothing to open', () => {
    expect(directionsUrl(30.97, 76.52)).toBe('https://www.google.com/maps/dir/?api=1&destination=30.97,76.52');
    expect(directionsPlan([{ no: 1, name: 'A', lat: 30.97, lng: 76.52 }])).toEqual({ kind: 'open', url: directionsUrl(30.97, 76.52) });
    expect(directionsPlan([{ no: 1, name: 'A', lat: 30.97, lng: 76.52 }, { no: 2, name: 'B', lat: null, lng: null }])).toEqual({ kind: 'pick' });
    expect(directionsPlan([{ no: 1, name: 'A' }])).toEqual({ kind: 'none' });
  });
  it('TC-I4-2 the button is on volunteer Home and the Polling day page', () => {
    expect(src('src/app/(tabs)/(home)/home.tsx')).toContain('<DirectionsButton />');
    expect(src('src/app/(tabs)/(poll)/poll.tsx')).toContain('<DirectionsButton compact />');
  });
});

describe('I10 percentage with the exact number', () => {
  it('TC-I10-2 every place that showed only a % now shows the count too', () => {
    expect(src('src/app/admin/(more)/overview.tsx')).toContain('r.contacted');
    expect(src('src/app/admin/(more)/poll.tsx')).toContain('`${b.pct}% · ${fmt(b.voted)}/${fmt(b.total)}`');
    expect(src('src/features/easy/admin/AdminScreens.tsx')).toContain("metric.kind === 'pct' ? ` · ${fmt(b.met)}/${fmt(b.total)}`");
    expect(src('src/features/easy/admin/Reports.tsx')).toContain('show(mt, v, b)');
    expect(src('src/app/admin/(more)/trend.tsx')).toContain("t('trend.votesN'");
    expect(src('src/design/components/Charts.tsx')).toContain('votes?.[k]');
    expect(src('src/features/map/LastResult.tsx')).toContain('l.oursVotes');
  });
});

describe('dec06 round 3: readable numbers', () => {
  it('TC-R3-1 dashboard house tiles show % of houses; booth tiles show % of booths', () => {
    const place = src('src/features/easy/admin/PlaceView.tsx');
    expect(place).toContain("mt.kind === 'house' && mt.key !== 'houses' ? housePct(mt.value(tot))");
    expect(place).toContain('pct={boothPct(bt.withVol)}');
    for (const k of ['noVol', 'S', 'M', 'W']) expect(place).toContain(`pct={boothPct(bt.${k})}`);
  });
  it('TC-R3-2 trend charts list votes and % per party / year; booth cards keep the name on its own line', () => {
    const charts = src('src/design/components/Charts.tsx');
    expect(charts).toContain('<ShareTable');
    const trend = src('src/app/admin/(more)/trend.tsx');
    expect(trend).toContain('<TrendCard');
    expect(trend).toContain('votes: d.years.map((y) => y.votes[k])'); // owner 2026-12-06: every party's votes per year (was ours vs rival)
  });
});

describe('dec06 round 4: one tidy card', () => {
  it('TC-R4-1 task rows, Trend booths and dashboard booths use PlaceCard (name left, % right, counts below, status last)', () => {
    const card = src('src/design/components/PlaceCard.tsx');
    expect(card).toContain('numberOfLines={3}');
    expect(src('src/app/admin/task.tsx')).toContain('<PlaceCard');
    expect(src('src/app/admin/(more)/trend.tsx')).toContain('<PlaceCard');
    expect(src('src/features/easy/admin/PlaceView.tsx')).toContain('<PlaceCard');
  });
});

describe('banner like a Facebook cover', () => {
  it('TC-BN-1 banner is 820 × 312, at most 640 wide and centred; crop and preview use the same shape; hint says 1640 × 624', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { BANNER_RATIO, BANNER_MAX_W } = require('@/features/shell/TeamBanner') as typeof import('@/features/shell/TeamBanner');
    expect(BANNER_RATIO).toBeCloseTo(820 / 312, 5);
    expect(BANNER_MAX_W).toBe(640);
    const page = src('src/app/admin/(more)/banner.tsx');
    expect(page).toContain('aspect: [205, 78]');
    expect(page).toContain('aspectRatio: BANNER_RATIO');
    expect(i18n.t('banner.hint')).toContain('1640 × 624');
  });
});

describe('dec06 round 5: Trend booth card', () => {
  it('TC-R5-1 number once (in the box), % right with (party votes / all votes) and change under it, status last', () => {
    const trend = src('src/app/admin/(more)/trend.tsx');
    expect(trend).toContain('const title = isBooth ? c.name.replace(');
    expect(trend).toContain('pctSub={');
    expect(trend).toContain('c.totalVotes');
    expect(src('src/design/components/PlaceCard.tsx')).toContain('{pctSub}');
  });
});

describe('dates are picked from a calendar, never typed', () => {
  it('TC-DT-1 task start / end, election date, roll date and valid-until use the calendar', () => {
    const files = ['src/app/admin/tasks.tsx', 'src/app/platform/elections.tsx', 'src/app/platform/upload.tsx', 'src/app/platform/customer/[id].tsx'];
    for (const f of files) {
      const s = src(f);
      expect(s).toContain('<DateField');
      expect(s).not.toMatch(/placeholder="(YYYY-MM-DD|20\d\d-\d\d-\d\d)"/);
    }
    const tasks = src('src/app/admin/tasks.tsx');
    expect(tasks).not.toContain("<Field label={t('admin.start')}");
    expect(tasks).not.toContain("<Field label={t('admin.end')}");
    const df = src('src/features/events/DateField.tsx');
    expect(df).toContain('onClear');
    expect(df).toContain('placeholder');
  });
});

describe('task dates have no length limit', () => {
  it('TC-DT-2 start / end any day (end not before start); the calendar jumps a whole year', () => {
    const tasks = src('src/app/admin/tasks.tsx');
    expect(tasks).toContain("const ANY_TO = '2099-12-31'");
    expect(tasks).toContain('min={start} max={ANY_TO}');
    expect(tasks).not.toContain('addDays(start, 365)');
    expect(src('src/features/events/DateField.tsx')).toContain('move(12)');
  });
});

describe('Trend year choice', () => {
  it('TC-TY-2 Trend offers each year and the comparison; the choice goes with the request and into deeper pages', () => {
    const trend = src('src/app/admin/(more)/trend.tsx');
    expect(trend).toContain("label: t('trend.compareYears'");
    expect(trend).toContain('adminApi.trend(mid, { level, key, keys, party, year })');
    expect(trend).toContain('...(year ? { year: String(year) } : {})');
  });
});

describe('Trend years chart: all parties', () => {
  it('TC-TA-1 one line per party; table Party · each year · Change', () => {
    const charts = src('src/design/components/Charts.tsx');
    expect(charts).toContain('export function PartyTrend(');
    expect(charts).toContain('dataSet={');
    const trend = src('src/app/admin/(more)/trend.tsx');
    expect(trend).toContain('<PartyTrend');
    expect(trend).not.toContain('<ShareTrend');
  });
});

describe('houses with / without phone for volunteers', () => {
  it('TC-HP-4 volunteer Home has both tiles opening the filtered house list; the house filter offers phone to volunteers', () => {
    const home = src('src/app/(tabs)/(home)/home.tsx');
    expect(home).toContain("hm: 'with'");
    expect(home).toContain("hm: 'without'");
    expect(home).toContain("t('em.m.housesMobile')");
    expect(home).toContain("t('em.m.housesNoMobile')");
    const list = src('src/features/easy/VoterListScreen.tsx');
    expect(list).not.toContain("...(isAdmin ? [{ title: t('easy.cat.phone'), icon: 'call', opts: (['with', 'without'] as const).map((x) => ({ key: x, label: filterWord(t, 'mobile', x), count: hs.filter(");
  });
});
