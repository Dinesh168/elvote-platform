/** TC-SP-1, TC-SP-2 (docs/test-cases/surnames-places.md). */
import type { Voter } from '@/api/types';
import { surnameOf, surnames } from './surnames';

describe('surnameOf (spec surnames-places O1)', () => {
  it('needs two real words; junk and one word give null; capitals merged', () => {
    expect(surnameOf('Gurpreet Singh Sandhu')).toBe('Sandhu');
    expect(surnameOf('Dinesh')).toBeNull();
    expect(surnameOf('Ramesh K.')).toBeNull();
    expect(surnameOf('123 ##')).toBeNull();
    expect(surnameOf('')).toBeNull();
    expect(surnameOf('RAMESH KUMAR')).toBe('Kumar');
    expect(surnameOf('ramesh  kumar ')).toBe('Kumar');
  });
});

describe('volunteer surnames list', () => {
  const v = (name: string, group?: 'our' | 'target' | 'opp') => ({ id: name, booth: 45, name, group } as unknown as Voter);
  it('one-word and junk names form one No surname row, last', () => {
    const rows = surnames([v('Ramesh Kumar', 'our'), v('SURESH KUMAR'), v('Dinesh'), v('Amit K.'), v('Gurpreet Singh')], 45);
    expect(rows.map((r) => r.surname)).toEqual(['Kumar', 'Singh', null]);
    expect(rows[0]).toMatchObject({ count: 2, our: 1, notMet: 1 });
    expect(rows[2]).toMatchObject({ count: 2 });
  });
});
