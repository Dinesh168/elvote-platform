/** TC-I1-2..4 (docs/test-cases/dec06-fixes.md): task progress from the task's level down to booths. */
import { groupsAt, levelsFor, onlyIn, placeOptions, sortGroups, within, type BoothProgress } from './drill';

const b = (no: number, zone: string, block: string | null, area: string | null, targeted: number, completed: number): BoothProgress =>
  ({ no, name: `B${no}`, zoneId: zone === 'Unassigned' ? null : zone, zone, block, area, targeted, completed });
const booths = [b(1, 'Z1', 'K1', 'A1', 10, 5), b(2, 'Z1', 'K1', 'A2', 20, 5), b(3, 'Z1', 'K2', 'A3', 10, 10), b(4, 'Z2', 'K3', 'A4', 40, 0)];

describe('I1 task drill-down', () => {
  it('TC-I1-2 levels start at the task level; a level with no names is skipped', () => {
    expect(levelsFor('all', booths)).toEqual(['zone', 'block', 'area', 'booth']);
    expect(levelsFor('zones', booths)).toEqual(['zone', 'block', 'area', 'booth']);
    expect(levelsFor('blocks', booths)).toEqual(['block', 'area', 'booth']);
    expect(levelsFor('areas', booths)).toEqual(['area', 'booth']);
    expect(levelsFor('booths', booths)).toEqual(['booth']);
    expect(levelsFor('all', booths.map((x) => ({ ...x, block: null })))).toEqual(['zone', 'area', 'booth']);
  });
  it('TC-I1-3 zone → block → area → booth adds up at every step', () => {
    const zones = groupsAt(booths, 'zone', '—');
    expect(zones.map((z) => [z.key, z.targeted, z.completed, z.pct])).toEqual([['Z1', 40, 20, 50], ['Z2', 40, 0, 0]]);
    const inZ1 = within(booths, [{ level: 'zone', key: 'Z1', label: 'Z1' }]);
    expect(groupsAt(inZ1, 'block', '—').map((g) => [g.key, g.targeted])).toEqual([['K1', 30], ['K2', 10]]);
    const inK1 = within(booths, [{ level: 'zone', key: 'Z1', label: 'Z1' }, { level: 'block', key: 'K1', label: 'K1' }]);
    expect(groupsAt(inK1, 'booth', '—').map((g) => g.label)).toEqual(['1 · B1', '2 · B2']);
  });
  it('TC-I1-4 the task opens its own page (no sheet with taps)', () => {
    const fs = jest.requireActual<typeof import('node:fs')>('node:fs');
    const path = jest.requireActual<typeof import('node:path')>('node:path');
    const list = fs.readFileSync(path.join(__dirname, '../../app/admin/tasks.tsx'), 'utf8');
    expect(list).toContain("pathname: '/admin/task'");
    expect(list).not.toContain('<TaskDrill');
    const page = fs.readFileSync(path.join(__dirname, '../../app/admin/task.tsx'), 'utf8');
    for (const x of ['<SegmentedControl', '<MultiSelect', 'sortGroups(', 'ConfirmDialog']) expect(page).toContain(x);
  });
});

describe('I1b task page: the admin picks how to see it', () => {
  it('TC-I1-5 See by any level; Only in any places above it; sort least / most / name', () => {
    const levels = levelsFor('all', booths);
    expect(placeOptions(booths, levels, 'booth', '—').map((o) => o.value)).toEqual(['zone:Z1', 'zone:Z2', 'block:K1', 'block:K2', 'block:K3', 'area:A1', 'area:A2', 'area:A3', 'area:A4']);
    expect(placeOptions(booths, levels, 'zone', '—')).toEqual([]);
    expect(placeOptions(booths, levels, 'area', '—').map((o) => o.level)).toEqual(['zone', 'zone', 'block', 'block', 'block']);
    const inZ1orK3 = onlyIn(booths, ['zone:Z1', 'block:K3']).map((b) => b.no);
    expect(inZ1orK3).toEqual([1, 2, 3, 4]);
    expect(onlyIn(booths, ['block:K1']).map((b) => b.no)).toEqual([1, 2]);
    expect(onlyIn(booths, []).length).toBe(4);
    const g = groupsAt(booths, 'booth', '—');
    expect(sortGroups(g, 'least').map((x) => x.key)).toEqual(['4', '2', '1', '3']);
    expect(sortGroups(g, 'most').map((x) => x.key)).toEqual(['3', '1', '2', '4']);
    expect(sortGroups(g, 'name').map((x) => x.key)).toEqual(['1', '2', '3', '4']);
  });
});
