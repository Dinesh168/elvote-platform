/** TC-MP-2, TC-HP-1, TC-UI-1..3 (docs/test-cases/trend-meetings-places.md). */
import en from '@/i18n/en.json';
import hi from '@/i18n/hi.json';
import pa from '@/i18n/pa.json';
import { meetingTone } from '@/features/events/logic';
import { placeOfScope } from '@/features/events/MeetingsCard';
import { bandVoterPct, houseBandVoters, type House } from '@/features/easy/logic';
import { nextLevel, placeKinds, placeOptions } from './places';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

describe('A8 map meetings colour', () => {
  it('TC-MP-2 relative to the top booth', () => {
    expect(meetingTone(10, 10)).toBe('good');
    expect(meetingTone(7, 10)).toBe('good');
    expect(meetingTone(6, 10)).toBe('mid');
    expect(meetingTone(5, 10)).toBe('mid');
    expect(meetingTone(4, 10)).toBe('low');
    expect(meetingTone(0, 10)).toBe('low');
    expect(meetingTone(0, 0)).toBe('na');
  });
});

describe('A7 house voters %', () => {
  it('TC-HP-1 voters per band and % of the place', () => {
    const h = (size: number) => ({ size } as House);
    const v = houseBandVoters([h(12), h(12), h(5), h(3), h(2), h(1)]);
    expect(v).toEqual({ xl: 24, l: 5, m: 3, s: 3 });
    expect(bandVoterPct(24, 100)).toBe('24%');
    expect(bandVoterPct(0, 0)).toBe('');
  });
});

describe('A5 trend places', () => {
  const places = {
    zones: [{ key: 'z1', name: 'North' }], blocks: [{ key: 'Nurpur Bedi', name: 'Nurpur Bedi', local: 'ਨੂਰਪੁਰ ਬੇਦੀ' }],
    areas: [{ key: 'Plata', name: 'Plata' }], booths: [{ key: '1', name: '1 · School' }],
  };
  it('TC-UI-2 only kinds with data; Area needs 2+', () => {
    expect(placeKinds(undefined)).toEqual(['assembly']);
    expect(placeKinds(places)).toEqual(['assembly', 'zone', 'block', 'booth']);
    expect(placeKinds({ ...places, areas: [...places.areas, { key: 'Haripur', name: 'Haripur' }], zones: [] })).toEqual(['assembly', 'block', 'area', 'booth']);
  });
  it('regional names in the second drop-down; key stays English', () => {
    expect(placeOptions(places, 'block', true)).toEqual([{ value: 'Nurpur Bedi', label: 'ਨੂਰਪੁਰ ਬੇਦੀ' }]);
    expect(placeOptions(places, 'block')).toEqual([{ value: 'Nurpur Bedi', label: 'Nurpur Bedi' }]);
  });
  it('rows open one level down', () => {
    expect(nextLevel('assembly', '01a20824-8534-7f59-840b-9a23e8abcce8')).toBe('zone');
    expect(nextLevel('assembly', '12')).toBe('booth');
    expect(nextLevel('block', '12')).toBe('booth');
  });
  it('A1 dashboard scope → meetings place', () => {
    expect(placeOfScope({ view: 'zone' })).toEqual({});
    expect(placeOfScope({ view: 'block', key: 'Ghanoli' })).toEqual({ block: 'Ghanoli' });
    expect(placeOfScope({ view: 'area', key: 'Plata', booth: 4 })).toEqual({ booth: 4 });
  });
});

describe('A4 / P1 strings', () => {
  it('TC-UI-1 tab is called Trend in every language', () => {
    expect(en.trend.title).toBe('Trend');
    expect(hi.trend.title).toBe('रुझान');
    expect(pa.trend.title).toBe('ਰੁਝਾਨ');
  });
  it('TC-UI-3 no "Village" in the admin trend / meeting strings', () => {
    const s = JSON.stringify({ trend: en.trend, events: en.events, meet: en.meet });
    expect(s).not.toMatch(/village/i);
  });
});
