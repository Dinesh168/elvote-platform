/** spec strength-by-share B1 (TC-SS-1): Weak < 20 %, Moderate 20–40 % (both ends), Strong > 40 %; latest year wins. */
import { describe, expect, it } from 'vitest';
import { autoStrength, type AcResults, type BoothYear } from '../src/lib/pastResults.js';

const b = (part: number, ours: number, total = 1000): BoothYear => ({ part, name: null, village: null, total, electors: null, sample: false, estimated: false, votes: { OUR: ours, X: total - ours } });
const res = (year: number, booths: BoothYear[]): AcResults => new Map([[year, new Map(booths.map((x) => [x.part, x]))]]);

describe('strength by vote share', () => {
  it('TC-SS-1 boundaries', () => {
    const s = autoStrength(res(2022, [b(1, 410), b(2, 400), b(3, 200), b(4, 199), b(5, 401), b(6, 0)]), 'OUR');
    expect([1, 2, 3, 4, 5, 6].map((p) => s.get(p))).toEqual(['S', 'M', 'M', 'W', 'S', 'W']);
  });
  it('TC-SS-2 no party → no worked-out values; latest year overrides an older one', () => {
    expect(autoStrength(res(2022, [b(1, 500)]), null).size).toBe(0);
    const two: AcResults = new Map([[2017, new Map([[1, b(1, 100)]])], [2022, new Map([[1, b(1, 500)]])]]);
    expect(autoStrength(two, 'OUR').get(1)).toBe('S');
  });
});

/** A house number longer than the column (varchar 30) is cut, not a failed merge (AC 03 load, 2026-11-27). */
import { checkRow } from '../src/lib/imports.js';
describe('roll upload', () => {
  it('TC-SS-3 house number cut to 30 characters', () => {
    const r = checkRow({ part_no: '1', sno: '1', epic: 'ABC1234567', name: 'Ram Patil', gender: 'Male', age: '40', house_no: 'x'.repeat(31) });
    expect(r.data!.house_no).toBe('x'.repeat(30));
  });
});
