/** TC-DM-2, 3, 4, 6, 7, 9 (docs/test-cases/dash-menu-text.md). */
import fs from 'node:fs';
import path from 'node:path';
import en from '@/i18n/en.json';
import hi from '@/i18n/hi.json';
import pa from '@/i18n/pa.json';
import { boothTiles, DASH_GROUPS, matchBooth, type BoothStatRow } from '@/features/easy/logic';
import { meetingLevels } from '@/features/events/logic';

describe('M1 schedule meeting: Where', () => {
  it('TC-DM-2 Area (2+ areas) and Booth; an edited meeting keeps its own place', () => {
    expect(meetingLevels({ areas: 3 })).toEqual(['area', 'booth']);
    expect(meetingLevels({ areas: 1 })).toEqual(['booth']);
    expect(meetingLevels({ areas: 3, editLevel: 'zone' })).toEqual(['zone', 'area', 'booth']);
    expect(meetingLevels({ areas: 0, editLevel: 'booth' })).toEqual(['booth']);
  });
});

const row = (o: Partial<BoothStatRow>) => ({ no: 1, total: 10, met: 0, our: 0, target: 0, opp: 0, metToday: 0, volunteers: 0, strength: 'M', ...o } as BoothStatRow);

describe('D2 booth tiles', () => {
  const rows = [row({ no: 1, volunteers: 2, strength: 'S' }), row({ no: 2, volunteers: 0, strength: 'W' }), row({ no: 3, volunteers: 1, strength: 'M' }),
    row({ no: 4, volunteers: 0, strength: 'S' }), row({ no: 5, volunteers: 3, strength: 'W' })];
  it('TC-DM-3 volunteer and strength filters', () => {
    expect(rows.filter((r) => matchBooth(r, { vol: 'with' })).map((r) => r.no)).toEqual([1, 3, 5]);
    expect(rows.filter((r) => matchBooth(r, { vol: 'none' })).map((r) => r.no)).toEqual([2, 4]);
    expect(rows.filter((r) => matchBooth(r, { str: 'S' })).map((r) => r.no)).toEqual([1, 4]);
    expect(rows.filter((r) => matchBooth(r, { str: 'W', vol: 'with' })).map((r) => r.no)).toEqual([5]);
  });
  it('TC-DM-4 tile counts add up', () => {
    const t = boothTiles(rows);
    expect(t).toEqual({ withVol: 3, noVol: 2, S: 2, M: 1, W: 2 });
    expect(t.withVol + t.noVol).toBe(rows.length);
    expect(t.S + t.M + t.W).toBe(rows.length);
  });
});

describe('T1 Target, not Swing', () => {
  const KEEP = new Set(['trend.menuSub', 'trend.childA11y', 'trend.heroA11y', 'win.uncovered_one', 'win.uncovered_other', 'win.swing']);
  const walk = (o: object, p: string[] = []): [string, string][] =>
    Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? walk(v as object, [...p, k]) : [[[...p, k].join('.'), String(v)] as [string, string]]));
  it('TC-DM-6 no voter-group text says Swing in any language', () => {
    for (const [lang, file, word] of [['en', en, /\bswing\b(?!\}\})/i], ['hi', hi, /स्विंग/], ['pa', pa, /ਸਵਿੰਗ/]] as const) {
      const bad = walk(file).filter(([k, v]) => !KEEP.has(k) && word.test(v.replace(/\{\{swing\}\}/g, '')));
      expect({ lang, bad }).toEqual({ lang, bad: [] });
    }
    expect(en.groups.target).toBe('Target');
    expect(hi.groups.target).toBe('टारगेट');
    expect(pa.groups.target).toBe('ਟਾਰਗੇਟ');
  });
});

describe('D3 dashboard groups', () => {
  it('TC-DM-7 no Not living here group on the dashboard', () => {
    expect(DASH_GROUPS).not.toContain('living');
  });
});

describe('S1 Settings does not repeat the side menu', () => {
  it('TC-DM-9 Settings has no Polling day, Poll, Trend, Win plan or Trace; keeps set-up rows', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/admin/(more)/more.tsx'), 'utf8');
    for (const p of ['/admin/polling', '/admin/poll', '/admin/trend', '/admin/win-plan', '/admin/trace']) expect(src).not.toContain(`'${p}'`);
    for (const p of ['/admin/zones', '/admin/banner', '/admin/team-qr']) expect(src).toContain(`'${p}'`);
  });
});
