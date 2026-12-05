/** TC-I1-2..4 (docs/test-cases/dec06-fixes.md): task progress from the task's level down to booths. */
import { groupsAt, levelsFor, within, type BoothProgress } from './drill';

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
  it('TC-I1-4 the task page uses the drill-down (not zones only)', () => {
    const fs = jest.requireActual<typeof import('node:fs')>('node:fs');
    const path = jest.requireActual<typeof import('node:path')>('node:path');
    const page = fs.readFileSync(path.join(__dirname, '../../app/admin/tasks.tsx'), 'utf8');
    expect(page).toContain('<TaskDrill');
    expect(page).not.toContain('open.byZone.map');
  });
});
