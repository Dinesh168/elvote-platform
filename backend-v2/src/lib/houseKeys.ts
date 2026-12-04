/**
 * spec house-size O1/O1b/Bands: the house each voter belongs to. A real house number is kept (trimmed); a missing one
 * (no digit, or only zeros; English, Devanagari, Gurmukhi digits) becomes a family group NA-01, NA-02 … per booth.
 * KEEP IN STEP with src/features/easy/houseKeys.ts (app) (same file, same tests).
 */
export interface HouseKeyInput { id: string; sno: number; house: string | null; section: string | number | null; name: string; relative: string | null; booth?: number | string }

const DIGIT = /[0-9०-९੦-੯]/g;
const ZERO = /^[0०੦]+$/;
export function isMissingHouse(h: string | null | undefined): boolean {
  const d = (h ?? '').match(DIGIT);
  return !d || ZERO.test(d.join(''));
}

const norm = (s: string | null | undefined) => (s ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

export function houseKeys(voters: HouseKeyInput[]): Map<string, string> {
  const out = new Map<string, string>();
  const byBooth = new Map<string, HouseKeyInput[]>();
  for (const v of voters) {
    if (!isMissingHouse(v.house)) { out.set(v.id, (v.house ?? '').trim()); continue; }
    const b = String(v.booth ?? '');
    const arr = byBooth.get(b);
    if (arr) arr.push(v);
    else byBooth.set(b, [v]);
  }
  for (const list of byBooth.values()) {
    const parent = list.map((_, i) => i);
    const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    const join = (a: number, b: number) => { const x = find(a); const y = find(b); if (x !== y) parent[Math.max(x, y)] = Math.min(x, y); };
    // Per section: same father/husband name → one family; a voter whose father/husband is another voter → one family.
    // (Two voters who only share their own name are NOT joined.)
    const key = (v: HouseKeyInput, s: string) => `${String(v.section ?? '')}\u0000${s}`;
    const named = new Map<string, number[]>();
    list.forEach((v, i) => { const n = norm(v.name); if (n) { const k = key(v, n); const a = named.get(k); if (a) a.push(i); else named.set(k, [i]); } });
    const relFirst = new Map<string, number>();
    list.forEach((v, i) => {
      const r = norm(v.relative);
      if (!r) return;
      const k = key(v, r);
      const f = relFirst.get(k);
      if (f === undefined) relFirst.set(k, i);
      else join(f, i);
      for (const j of named.get(k) ?? []) join(i, j);
    });
    // Groups numbered by their lowest serial number.
    const low = new Map<number, number>();
    list.forEach((v, i) => { const g = find(i); low.set(g, Math.min(low.get(g) ?? Infinity, v.sno)); });
    const order = [...low.entries()].sort((a, b) => a[1] - b[1]).map(([g]) => g);
    const label = new Map(order.map((g, i) => [g, `NA-${String(i + 1).padStart(2, '0')}`]));
    list.forEach((v, i) => out.set(v.id, label.get(find(i))!));
  }
  return out;
}

export type HouseBand = 'xl' | 'l' | 'm' | 's';
export const HOUSE_BANDS: HouseBand[] = ['xl', 'l', 'm', 's'];
export const houseBand = (size: number): HouseBand => (size >= 10 ? 'xl' : size >= 5 ? 'l' : size >= 3 ? 'm' : 's');
export function bandCounts(sizes: number[]): Record<HouseBand, number> {
  const c = { xl: 0, l: 0, m: 0, s: 0 };
  for (const n of sizes) if (n > 0) c[houseBand(n)] += 1;
  return c;
}
