/** TC-DP-9, TC-DP-10 (docs/test-cases/drive-places.md). */
import fs from 'node:fs';
import path from 'node:path';
import { leftOutBooths, scopeLine } from './drivePlaces';

const read = (p: string) => fs.readFileSync(path.join(__dirname, '../../app', p), 'utf8');
const t = (k: string, o?: Record<string, unknown>) => (o ? `${k}:${JSON.stringify(o)}` : k);

describe('D3 booths already in this task', () => {
  it('TC-DP-10 picked booths that a running task of this type already covers, in pick order', () => {
    expect(leftOutBooths(['31', '12', '15'], [{ no: 12, task: 'Women outreach', endsOn: '2026-12-10' }, { no: 99, task: 'x', endsOn: 'y' }])).toEqual([12]);
    expect(leftOutBooths([], [{ no: 12, task: 'x', endsOn: 'y' }])).toEqual([]);
  });
});

describe('D2 what a task was set for', () => {
  it('shows the kind and the picked names (whole assembly, older tasks)', () => {
    expect(scopeLine(t, 'all', [])).toBe('admin.allBooths');
    expect(scopeLine(t, 'blocks', ['Ghanoli', 'Nuhon'])).toBe('trend.kind.block: Ghanoli, Nuhon');
    expect(scopeLine(t, 'booths', ['12', '15', '31', '40', '41', '42', '43'])).toBe('trend.kind.booth: 12, 15, 31, 40, 41, 42 +1');
    expect(scopeLine(t, 'zones', [])).toBe('trend.kind.zone');
  });
});

describe('S1 surname opens its own page', () => {
  it('TC-DP-9 rows push /admin/surname; no pop-up sheet; the page lives in the Dashboard stack', () => {
    const list = read('admin/(dashboard)/surnames.tsx');
    expect(list).toContain("pathname: '/admin/surname'");
    expect(list).not.toContain('<Sheet');
    expect(fs.existsSync(path.join(__dirname, '../../app/admin/(dashboard)/surname.tsx'))).toBe(true);
  });
});
