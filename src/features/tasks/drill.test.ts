/** TC-I1-2..4 (docs/test-cases/dec06-fixes.md): task progress from the task's level down to booths. */
import { groupsAt, levelOptions, levelsFor, onlyRows, sortGroups, within, type BoothProgress } from './drill';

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
    for (const x of ['<SegmentedControl', '<MultiSelect', 'sortGroups(', 'ConfirmDialog', 'levelOptions(', '<PlaceCard']) expect(page).toContain(x);
  });
});

describe('I1b task page: the admin picks how to see it', () => {
  it('TC-I1-5 Only in lists the chosen level (zones for Zone, areas for Area); picks narrow the rows; sort', () => {
    expect(levelOptions(booths, 'zone', '—').map((o) => o.key)).toEqual(['Z1', 'Z2']);
    expect(levelOptions(booths, 'area', '—').map((o) => o.key)).toEqual(['A1', 'A2', 'A3', 'A4']);
    expect(levelOptions(booths, 'booth', '—').map((o) => o.key)).toEqual(['1', '2', '3', '4']);
    const areas = groupsAt(booths, 'area', '—');
    expect(onlyRows(areas, ['A2', 'A4']).map((g) => g.key)).toEqual(['A2', 'A4']);
    expect(onlyRows(areas, []).length).toBe(4);
    const g = groupsAt(booths, 'booth', '—');
    expect(sortGroups(g, 'least').map((x) => x.key)).toEqual(['4', '2', '1', '3']);
    expect(sortGroups(g, 'most').map((x) => x.key)).toEqual(['3', '1', '2', '4']);
    expect(sortGroups(g, 'name').map((x) => x.key)).toEqual(['1', '2', '3', '4']);
  });
});
