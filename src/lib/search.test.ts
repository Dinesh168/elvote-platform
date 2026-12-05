/** TC-SR-3..8 (docs/test-cases/phones-meetings-search.md): one search rule for every search box (spec A8). */
import { closeness, normText, rankText, searchList } from './search';

describe('A8 normalise', () => {
  it('TC-SR-3 spelling variants collapse', () => {
    expect(normText('Sharma')).toBe(normText('Sarma'));
    expect(normText('Gurpreet')).toBe(normText('Gurprit'));
    expect(normText('Waheguru')).toBe(normText('Vaheguru'));
    expect(normText('Plata.')).toBe('plata');
    expect(normText('ਨੂਰਪੁਰ ਬੇਦੀ')).toBe('ਨੂਰਪੁਰਬੇਦੀ');
  });
});

describe('A8 rank', () => {
  it('TC-SR-4 exact → starts with → a word starts with → contains', () => {
    expect(rankText('plata', ['Plata'])).toBe(0);
    expect(rankText('pla', ['Plata, Amister'])).toBe(1);
    expect(rankText('am', ['Plata, Amister'])).toBe(2);
    expect(rankText('ist', ['Plata, Amister'])).toBe(3);
    expect(rankText('xyz', ['Plata, Amister'])).toBeNull();
  });
  it('TC-SR-5 numbers match from the start', () => {
    expect(rankText('12', [], [12])).toBe(0);
    expect(rankText('12', [], [120])).toBe(1);
    expect(rankText('12', [], [112])).toBeNull();
  });
  it('regional script still matches by contains / word start', () => {
    expect(rankText('ਬੇਦੀ', ['ਨੂਰਪੁਰ ਬੇਦੀ'])).toBe(2);
  });
});

describe('A8 close spellings', () => {
  it('TC-SR-6 1 slip for 4–6 letters, 2 for 7+, none for 3 or fewer', () => {
    expect(closeness('Amritser', ['Amritsar'])).toBe(1);
    expect(closeness('plta', ['Plata'])).toBe(1);
    expect(closeness('palta', ['Plata'])).toBe(1);
    expect(closeness('amistre', ['Plata, Amister'])).toBeLessThanOrEqual(2);
    expect(closeness('pzx', ['Plata'])).toBeNull();
    expect(closeness('qqqqq', ['Plata'])).toBeNull();
  });
  it('TC-SR-7 searchList: matches in rank order, close ones only when few', () => {
    const items = ['Haripur', 'Plata, Amister', 'Amloh', 'Nurpur Bedi', 'Kampur'];
    const r = searchList(items, 'am', (x) => [x]);
    expect(r.items).toEqual(['Amloh', 'Plata, Amister', 'Kampur']);
    expect(r.close).toEqual([]);
    const f = searchList(items, 'Haripor', (x) => [x]);
    expect(f.items).toEqual([]);
    expect(f.close).toEqual(['Haripur']);
  });
  it('TC-SR-8 empty query returns everything in the original order', () => {
    const items = ['b', 'a'];
    expect(searchList(items, '  ', (x) => [x])).toEqual({ items, close: [] });
  });
});
