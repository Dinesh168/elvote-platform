/** TC-VSE-1, 3, 6, 7 (docs/test-cases/voter-surname-epic.md). */
import type { Voter } from '@/api/types';
import { surnames } from '@/features/voters/surnames';
import { surnameScope, visibleVoters, type Keep } from './logic';

const base: Voter = {
  id: '1', booth: 1, sno: 1, name: 'Ram Patil', relation: 'S/o', relative: 'X', age: 40, gender: 'M',
  house: '1', ward: '1', village: 'V', epic: 'ABC1234567', residence: 'here', needsHelp: false,
};
const v = (o: Partial<Voter>): Voter => ({ ...base, ...o });

describe('surname rule (O1)', () => {
  // One-word names changed by spec surnames-places O1 (owner 2026-12-05): they count under No surname (null), last.
  it('TC-VSE-1 last word: two words → second, three words → last, one word → No surname', () => {
    const r = surnames([v({ id: 'a', name: 'Ram Patil' }), v({ id: 'b', name: 'Ram Kumar Patil' }), v({ id: 'c', name: ' Patil ' })], 1);
    expect(r).toEqual([expect.objectContaining({ surname: 'Patil', count: 2 }), expect.objectContaining({ surname: null, count: 1 })]);
  });
});

describe('marked voter stays (V2)', () => {
  const list = [v({ id: 'a', sno: 1, group: 'target' }), v({ id: 'b', sno: 2, group: 'our' }), v({ id: 'c', sno: 3, group: 'target' })];
  const f = { grp: 'target' as const };
  it('TC-VSE-6 the kept voter stays even when it no longer matches the filter', () => {
    const keep: Keep = { id: 'b', f, q: '' };
    expect(visibleVoters(list, f, '', 'sno', keep).map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(visibleVoters(list, f, '', 'sno', null).map((x) => x.id)).toEqual(['a', 'c']);
  });
  it('TC-VSE-7 a filter or search change drops the kept voter', () => {
    const keep: Keep = { id: 'b', f, q: '' };
    expect(visibleVoters(list, { grp: 'target' }, '', 'sno', keep).map((x) => x.id)).toEqual(['a', 'c']);
    expect(visibleVoters(list, f, 'zz', 'sno', keep).map((x) => x.id)).toEqual([]);
  });
});

describe('surname scope (A1)', () => {
  it('TC-VSE-3 assembly / zone / booth → API filter', () => {
    expect(surnameScope('assembly', 'z1', 12)).toEqual({});
    expect(surnameScope('zone', 'z1', 12)).toEqual({ zone: 'z1' });
    expect(surnameScope('booth', 'z1', 12)).toEqual({ booth: 12 });
    expect(surnameScope('zone', undefined, undefined)).toEqual({});
  });
});
