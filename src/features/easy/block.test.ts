/** TC-BK-3/4 (docs/test-cases/block-ac50-meta.md). */
import type { BoothStatRow } from './logic';
import { groupKey, groupsOf, scopeFromParams } from './admin/scope';

jest.mock('@/stores/session', () => ({ useActiveMembership: () => null }));

const row = (no: number, block: string | null, blockLocal: string | null, area = 'Plata', areaLocal: string | null = 'ਪਲਾਟਾ') =>
  ({ no, name: `B${no}`, area, areaLocal, block, blockLocal, zoneId: null, zone: null } as unknown as BoothStatRow);

describe('block grouping (spec block-ac50-meta K2)', () => {
  const rows = [row(1, 'Nurpur Bedi', 'ਨੂਰਪੁਰ ਬੇਦੀ'), row(2, 'Nurpur Bedi', 'ਨੂਰਪੁਰ ਬੇਦੀ'), row(3, 'Ghanoli', 'ਘਨੌਲੀ', 'Nuhon', null), row(4, null, null)];
  it('TC-BK-3 groups by block; Punjabi names when regional; key stays English', () => {
    expect(groupsOf(rows, 'block')).toEqual([{ key: 'Ghanoli', name: 'Ghanoli', booths: 1 }, { key: 'Nurpur Bedi', name: 'Nurpur Bedi', booths: 2 }]);
    expect(groupsOf(rows, 'block', true).map((g) => [g.key, g.name, g.booths])).toContainEqual(['Nurpur Bedi', 'ਨੂਰਪੁਰ ਬੇਦੀ', 2]);
    expect(groupsOf(rows, 'area', true).find((g) => g.key === 'Nuhon')?.name).toBe('Nuhon'); // no Punjabi → English
    expect(groupKey(rows[3], 'block')).toBeNull();
  });
  it('TC-BK-4 view=block survives the route', () => {
    expect(scopeFromParams({ view: 'block', key: 'Ghanoli' })).toMatchObject({ view: 'block', key: 'Ghanoli' });
    expect(scopeFromParams({ view: 'nonsense' }).view).toBe('zone');
  });
});
