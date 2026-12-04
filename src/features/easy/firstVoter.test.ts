/** spec booth-address-first-voter F1: "First time voter" = 18–22 everywhere on the phone. */
import type { Voter } from '@/api/types';
import { selectBoothStats } from '@/features/stats/selectors';
import { PRESETS } from '@/features/voters/filter';
import en from '@/i18n/en.json';
import hi from '@/i18n/hi.json';
import pa from '@/i18n/pa.json';
import { ageIn } from './logic';

const v = (age: number): Voter => ({ id: String(age), booth: 1, sno: age, name: 'A B', relation: 'S/o', relative: 'C', age, gender: 'M', house: '1', ward: '1', village: 'V', epic: 'ABC1234567', residence: 'here', needsHelp: false });

describe('first time voter 18–22', () => {
  it('TC-FV-1 band, preset and counts include 22, not 23', () => {
    expect([18, 20, 22, 23].map((a) => ageIn(a, 'a1'))).toEqual([true, true, true, false]);
    expect([18, 22, 23].map((a) => PRESETS.ageFirst(v(a)))).toEqual([true, true, false]);
    expect(selectBoothStats([v(19), v(22), v(23), v(40)], 1).ageFirst).toBe(2);
  });
  it('TC-FV-2 labels say First time voter 18–22 in every language', () => {
    expect(en.easy.firstVote).toBe('First time voter');
    for (const j of [en, hi, pa]) expect(JSON.stringify(j)).not.toMatch(/18–20/);
    expect(JSON.stringify(en)).toMatch(/18–22/);
  });
});
