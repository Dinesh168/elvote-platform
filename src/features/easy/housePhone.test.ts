/** TC-HP-1..3 (docs/test-cases/house-phone.md): houses with / without a phone number. */
import fs from 'node:fs';
import path from 'node:path';
import type { Voter } from '@/api/types';
import { DASH_GROUPS, housePhone, houseList, METRICS, type BoothStatRow } from './logic';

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
