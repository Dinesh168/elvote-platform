/** TC-HP-1..3, TC-HP-5..7 (docs/test-cases/house-phone.md): houses with / without a phone number. */
import fs from 'node:fs';
import path from 'node:path';
import type { Voter } from '@/api/types';
import { boothTotals, DASH_GROUPS, housePhone, houseList, matchVoter, METRICS, type BoothStatRow } from './logic';

const v = (id: string, house: string, mobile?: string) => ({ id, booth: 1, sno: Number(id), name: `V${id}`, house, mobile } as unknown as Voter);

describe('house-phone H1', () => {
  it('TC-HP-1 a house has a phone when at least one voter in it has a number', () => {
    const hs = houseList([v('1', '5', '9876500001'), v('2', '5'), v('3', '5'), v('4', '5'), v('5', '7'), v('6', '7')]);
    const byNo = new Map(hs.map((h) => [h.house, h]));
    expect(housePhone(byNo.get('5')!)).toBe(true); // 1 of 4 has a phone
    expect(housePhone(byNo.get('7')!)).toBe(false);
  });

  it('TC-HP-2 dashboard tiles in the Houses group: with + without = all houses', () => {
    const withM = METRICS.find((x) => x.key === 'housesMobile')!;
    const noM = METRICS.find((x) => x.key === 'housesNoMobile')!;
    expect(withM.group).toBe('houses');
    expect(noM.group).toBe('houses');
    expect(DASH_GROUPS).toContain('houses');
    const r = { houses: 120, housesWithMobile: 45 } as BoothStatRow;
    expect(withM.value(r)).toBe(45);
    expect(noM.value(r)).toBe(75);
    expect(withM.value(r) + noM.value(r)).toBe(r.houses);
  });
});

describe('house-phone H2', () => {
  it('TC-HP-3 a booth tile opens its house list filtered by phone; the list understands the filter', () => {
    const place = fs.readFileSync(path.join(__dirname, 'admin/PlaceView.tsx'), 'utf8');
    expect(place).toContain("mt.key === 'housesMobile' ? 'with'");
    const list = fs.readFileSync(path.join(__dirname, 'VoterListScreen.tsx'), 'utf8');
    expect(list).toContain('housePhone(h)');
    expect(list).toContain('params.hm');
  });
});

describe('house-phone H3 (booth page numbers)', () => {
  const g = (id: string, house: string, group?: 'our' | 'target' | 'opp', mobile?: string) =>
    ({ ...v(id, house, mobile), group, residence: 'here', needsHelp: false, gender: 'M', age: 40 } as unknown as Voter);

  it('TC-HP-5 houses with / without a phone come from the booth voter list and match the house list', () => {
    const vs = [g('1', '5', undefined, '9876500001'), g('2', '5'), g('3', '5'), g('4', '5'), g('5', '7'), g('6', '7'), g('7', '9', undefined, '9876500002'), g('8', '9', undefined, '9876500003')];
    const t = boothTotals(vs);
    const withList = houseList(vs).filter((h) => housePhone(h)).length;
    expect(t.houses).toBe(3);
    expect(t.housesWithMobile).toBe(2);
    expect(t.housesWithMobile).toBe(withList);
    const noM = METRICS.find((x) => x.key === 'housesNoMobile')!;
    expect(noM.value(t)).toBe(1);
  });

  it('TC-HP-6 Swing / Opposition with a phone match their filtered voter lists', () => {
    const vs = [g('1', '1', 'target', '9876500001'), g('2', '1', 'target', '9876500002'), g('3', '2', 'target'), g('4', '3', 'opp', '9876500003'), g('5', '3', 'opp'), g('6', '4', 'our', '9876500004')];
    const t = boothTotals(vs);
    expect(t.targetMobile).toBe(2);
    expect(t.oppMobile).toBe(1);
    expect(t.ourMobile).toBe(1);
    expect(t.targetMobile).toBe(vs.filter((x) => matchVoter(x, { grp: 'target', mobile: 'with' })).length);
    expect(t.oppMobile).toBe(vs.filter((x) => matchVoter(x, { grp: 'opp', mobile: 'with' })).length);
  });

  it('TC-HP-7 no numbers → 0 with, all without; empty booth → 0 / 0', () => {
    const t = boothTotals([g('1', '1'), g('2', '2'), g('3', '2')]);
    expect(t.housesWithMobile).toBe(0);
    expect(t.houses - t.housesWithMobile).toBe(2);
    const e = boothTotals([]);
    expect(e.houses).toBe(0);
    expect(e.housesWithMobile).toBe(0);
  });
});
