/** TC-PH-1/2, TC-UI-4 (docs/test-cases/phones-meetings-search.md). */
import en from '@/i18n/en.json';
import hi from '@/i18n/hi.json';
import pa from '@/i18n/pa.json';
import type { Voter } from '@/api/types';
import { METRICS, SHORTCUT_FILTER, searchVoter, shortcutCounts, visibleVoters } from './logic';

describe('A1 phones groups', () => {
  it('TC-PH-1 dashboard Phones group has Our, Swing and Opposition with mobile', () => {
    const keys = METRICS.filter((m) => m.group === 'phones').map((m) => m.key);
    expect(keys).toEqual(expect.arrayContaining(['ourMobile', 'targetMobile', 'oppMobile']));
    const row = { targetMobile: 3, oppMobile: 2 } as never;
    expect(METRICS.find((m) => m.key === 'targetMobile')!.value(row)).toBe(3);
    expect(METRICS.find((m) => m.key === 'oppMobile')!.value(row)).toBe(2);
  });
  it('TC-PH-2 volunteer Home counts swing / opposition with mobile', () => {
    const v = (group: Voter['group'], mobile: string | null) => ({ group, mobile } as unknown as Voter);
    expect(SHORTCUT_FILTER.targetWithPhone).toEqual({ grp: 'target', mobile: 'with' });
    const c = shortcutCounts([v('target', '9876543210'), v('target', null), v('opp', '9876543211')]);
    expect(c.targetWithPhone).toBe(1);
    expect(c.oppWithPhone).toBe(1);
  });
});

describe('A8 voter search on the phone', () => {
  const mk = (id: string, name: string) => ({ id, sno: Number(id), name, nameLocal: null, relative: '', house: '', epic: 'ABC0000000' } as unknown as Voter);
  const list = [mk('1', 'Gurpreet Kaur'), mk('2', 'Amandeep Singh'), mk('3', 'Harjit Kaur')];
  it('TC-SR-10 a word start matches; a slip shows the voter after the matches', () => {
    expect(searchVoter(list[0], 'kau')).toBe(true);
    expect(searchVoter(list[0], 'gurprit')).toBe(true); // ee ≈ i
    expect(visibleVoters(list, {}, 'Amandep', 'sno', null).map((x) => x.id)).toEqual(['2']);
    expect(visibleVoters(list, {}, 'Harjeet', 'sno', null).map((x) => x.id)).toEqual(['3']);
  });
});

describe('A4 strings', () => {
  it('TC-UI-4 card title is Meetings & Events; delete strings in every language', () => {
    expect(en.meet.title).toBe('Meetings & Events');
    for (const j of [en, hi, pa]) {
      expect(j.events.delete).toBeTruthy();
      expect(j.events.deleteTitle).toBeTruthy();
      expect(j.common.didYouMean).toBeTruthy();
      expect(j.em.m.targetMobile).toBeTruthy();
      expect(j.bmap.meetNextN_other).toContain('{{count}}');
    }
  });
});
