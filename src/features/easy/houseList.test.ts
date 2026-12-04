/** TC-HL-1/2 (docs/test-cases/house-list.md). */
import type { Voter } from '@/api/types';
import { houseList, houseSections, sortHouses } from './logic';

const v = (sno: number, house: string): Voter => ({
  id: `v${sno}`, booth: 1, sno, name: `N${sno}`, relation: 'S/o', relative: 'R', age: 30, gender: 'M', house, ward: '1', village: 'X', epic: `E${sno}`, residence: 'here', needsHelp: false,
} as Voter);

describe('house list (spec house-list)', () => {
  const list = [v(9, '3'), v(6, '12'), v(5, '12')];
  it('TC-HL-2 serial order follows the roll; house order follows the number', () => {
    expect(sortHouses(houseList(list), 'sno').map((h) => h.house)).toEqual(['12', '3']);
    expect(sortHouses(houseList(list), 'house').map((h) => h.house)).toEqual(['3', '12']);
  });
  it('TC-HL-1 a heading per house, then its voters in serial order', () => {
    const items = houseSections(sortHouses(houseList(list), 'sno'));
    expect(items.map((x) => (x.kind === 'band' ? `${x.house}·${x.count}` : x.voter.sno))).toEqual(['12·2', 5, 6, '3·1', 9]);
  });
});
