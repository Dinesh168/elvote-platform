/** TC-WR-7 … TC-WR-9 (docs/test-cases/ward-relation.md): ward texts for ward teams, assembly texts unchanged for everyone else. */
import en from './en.json';
import hi from './hi.json';
import pa from './pa.json';
import wardEn from './ward/en.json';
import wardHi from './ward/hi.json';
import wardPa from './ward/pa.json';
import { i18n, initI18n } from './index';
import { applyUnit, currentUnit, unitFor } from './unit';

type Tree = { [k: string]: string | Tree };
const flat = (o: Tree, p = ''): [string, string][] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [[p + k, v] as [string, string]] : flat(v, `${p}${k}.`)));
const BASE = { en, hi, pa } as unknown as Record<string, Tree>;
const WARD = { en: wardEn, hi: wardHi, pa: wardPa } as unknown as Record<string, Tree>;
const sameAsShipped = () => {
  for (const lng of ['en', 'hi', 'pa']) for (const [k, v] of flat(BASE[lng])) expect([lng, k, i18n.getFixedT(lng)(k)]).toEqual([lng, k, v]);
};

beforeAll(async () => { await initI18n('en'); });
afterEach(() => applyUnit('ac'));

describe('ward texts (W1, W2)', () => {
  it('TC-WR-9 override files: only existing keys, same {{placeholders}}, same keys in all three languages', () => {
    const keys = (lng: string) => flat(WARD[lng]).map(([k]) => k).sort();
    expect(keys('hi')).toEqual(keys('en'));
    expect(keys('pa')).toEqual(keys('en'));
    const holes = (s: string) => (s.match(/{{\w+}}/g) ?? []).sort();
    for (const lng of ['en', 'hi', 'pa']) {
      const base = Object.fromEntries(flat(BASE[lng]));
      for (const [k, v] of flat(WARD[lng])) {
        expect([lng, k, k in base]).toEqual([lng, k, true]);
        expect([lng, k, holes(v)]).toEqual([lng, k, holes(base[k])]);
      }
    }
  });

  it('TC-WR-8 with assembly teams every text is exactly as shipped', () => {
    expect(currentUnit()).toBe('ac');
    applyUnit('ac');
    sameAsShipped();
  });

  it('TC-WR-7 a ward team reads "Ward 28 · Maloya" in en / hi / pa; other texts unchanged', () => {
    applyUnit('ward');
    expect(currentUnit()).toBe('ward');
    expect(i18n.getFixedT('en')('admin.acTitle', { no: 28, name: 'Maloya' })).toBe('Ward 28 · Maloya');
    expect(i18n.getFixedT('hi')('admin.acTitle', { no: 28, name: 'Maloya' })).toBe('वार्ड 28 · Maloya');
    expect(i18n.getFixedT('pa')('admin.acTitle', { no: 28, name: 'Maloya' })).toBe('ਵਾਰਡ 28 · Maloya');
    expect(i18n.getFixedT('en')('easy.wholeAc')).toBe('Whole ward');
    expect(i18n.getFixedT('en')('rel.so')).toBe('S/o');
    expect(i18n.getFixedT('en')('platform.acRow', { no: 28, name: 'Maloya' })).toBe('AC 28 · Maloya'); // super-admin keeps AC
  });

  it('TC-WR-8 ward → assembly puts every original text back', () => {
    applyUnit('ward');
    applyUnit('ac');
    sameAsShipped();
  });

  it('TC-WR-10 ward texts only inside a ward team in admin or volunteer mode', () => {
    expect(unitFor('admin', { unit: 'ward' })).toBe('ward');
    expect(unitFor('volunteer', { unit: 'ward' })).toBe('ward');
    expect(unitFor('platform', { unit: 'ward' })).toBe('ac');
    expect(unitFor('admin', { unit: 'ac' })).toBe('ac');
    expect(unitFor('admin', {})).toBe('ac'); // older server without unit
    expect(unitFor(null, null)).toBe('ac');
  });
});
