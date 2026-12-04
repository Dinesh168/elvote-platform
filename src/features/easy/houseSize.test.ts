/** TC-HS-1..8, TC-HS-13 (docs/test-cases/house-size.md). Same vectors as backend-v2/test/99zzzzzzzz-house-size.test.ts. */
import type { Voter } from '@/api/types';
import { bandCounts, houseBand, houseKeys, isMissingHouse } from './houseKeys';
import { houseList, houseSizeOf } from './logic';

const v = (sno: number, house: string, name: string, relative: string, ward = '1', booth = 1): Voter => ({
  id: `v${booth}-${sno}`, booth, sno, name, relation: 'S/o', relative, age: 30, gender: 'M', house, ward, village: 'X', epic: `E${sno}`, residence: 'here', needsHelp: false,
} as Voter);
const inp = (x: Voter) => ({ id: x.id, sno: x.sno, house: x.house, section: x.ward, name: x.name, relative: x.relative });

describe('house size (spec house-size)', () => {
  it('TC-HS-1 missing values', () => {
    for (const h of ['', ' ', '.', '..', '-', ',', 'ਨਾ', 'ਸ਼ਾਮਪੁਰਾ', '0', '00', '0/0', '੦', '०']) expect([h, isMissingHouse(h)]).toEqual([h, true]);
  });
  it('TC-HS-2 real values', () => {
    for (const h of ['12', '12/3', 'A-45', 'ਮਕਾਨ ਨੰ 99', '१२', '੧੨', '0-5']) expect([h, isMissingHouse(h)]).toEqual([h, false]);
  });

  // Three families in one section, all house "0": Ram (father) + wife + 3 children; Shyam + wife + 2 children; Mohan + 2 children.
  const fam = [
    v(1, '0', 'Ram Lal', 'Hari Lal'), v(2, '0', 'Sita', 'Ram Lal'), v(3, '0', 'Ajay', 'Ram  lal'), v(4, '0', 'Vijay', 'Ram Lal'), v(5, '0', 'Rita', 'Ram Lal'),
    v(6, '00', 'Shyam', 'Kishan'), v(7, '0', 'Gita', 'Shyam'), v(8, '.', 'Amit', 'Shyam'), v(9, '-', 'Sumit', 'Shyam'),
    v(10, '0', 'Mohan', 'Bhola'), v(11, '', 'Raju', 'Mohan'), v(12, '0', 'Pinky', 'Mohan'),
  ];
  it('TC-HS-3 + TC-HS-8 families become NA-01 (5), NA-02 (4), NA-03 (3)', () => {
    const k = houseKeys(fam.map(inp));
    const by = new Map<string, number>();
    for (const x of fam) by.set(k.get(x.id)!, (by.get(k.get(x.id)!) ?? 0) + 1);
    expect([...by.entries()]).toEqual([['NA-01', 5], ['NA-02', 4], ['NA-03', 3]]);
  });
  it('TC-HS-4 same father in two sections → two groups', () => {
    const k = houseKeys([v(1, '0', 'A', 'Baldev', '1'), v(2, '0', 'B', 'Baldev', '2')].map(inp));
    expect(k.get('v1-1')).toBe('NA-01');
    expect(k.get('v1-2')).toBe('NA-02');
  });
  it('TC-HS-5 + TC-HS-6 lone voter own group; real numbers kept and skipped', () => {
    const k = houseKeys([v(1, '12', 'A', 'X'), v(2, '0', 'B', 'Y'), v(3, ' 12 ', 'C', 'Y'), v(4, '0', 'D', 'Z')].map(inp));
    expect([k.get('v1-1'), k.get('v1-2'), k.get('v1-3'), k.get('v1-4')]).toEqual(['12', 'NA-01', '12', 'NA-02']);
  });
  it('TC-HS-7 bands', () => {
    expect([11, 10, 9, 5, 4, 3, 2, 1].map(houseBand)).toEqual(['xl', 'xl', 'l', 'l', 'm', 'm', 's', 's']);
    expect(bandCounts([11, 5, 9, 3, 4, 2, 1])).toEqual({ xl: 1, l: 2, m: 2, s: 2 });
  });
  it('houseList uses NA groups; houseSizeOf gives each voter its band', () => {
    const list = [...fam, v(20, '7', 'P', 'Q')];
    expect(houseList(list).map((h) => `${h.house}·${h.size}`)).toEqual(['7·1', 'NA-01·5', 'NA-02·4', 'NA-03·3']);
    const sz = houseSizeOf(list);
    expect([sz.get('v1-1'), sz.get('v1-6'), sz.get('v1-10'), sz.get('v1-20')]).toEqual(['l', 'm', 'm', 's']);
  });
  it('NA numbering is per booth', () => {
    const k = houseKeys([v(1, '0', 'A', 'X', '1', 1), v(1, '0', 'A', 'X', '1', 2)].map((x) => ({ ...inp(x), booth: x.booth })));
    expect([k.get('v1-1'), k.get('v2-1')]).toEqual(['NA-01', 'NA-01']);
  });
});
