/**
 * spec phones-meetings-search A8: one search rule for every search box (places, volunteers, surnames, houses, voters,
 * drop-downs). Works on the phone, offline. Order: exact → whole name starts with → a word starts with → contains;
 * when few match, close spellings (1 slip for 4–6 letters, 2 for 7+) are offered after a "Did you mean" line.
 */

/** Common spelling variants in Indian names written in English letters (applied before doubled letters collapse). */
const VARIANTS: [RegExp, string][] = [
  [/aa/g, 'a'], [/ee/g, 'i'], [/oo/g, 'u'], [/ph/g, 'f'], [/sh/g, 's'], [/kh/g, 'k'], [/w/g, 'v'], [/z/g, 'j'],
];
const PUNCT = /[\s.,/()'"_-]+/g;
const WORDS = /[\s,/()-]+/;

/** Lower case, no spaces / punctuation, spelling variants folded, doubled letters made single. */
export function normText(s: string): string {
  let x = s.toLowerCase().replace(PUNCT, '');
  for (const [re, to] of VARIANTS) x = x.replace(re, to);
  return x.replace(/([a-z])\1+/g, '$1');
}

/** Short queries (1–2 letters) are matched as typed: folding them ("zz" → "j") would match far too much. */
const plain = (s: string) => s.toLowerCase().replace(PUNCT, '');
const words = (s: string, norm: (x: string) => string = normText) => s.split(WORDS).map(norm).filter(Boolean);

/**
 * Rank of an item for a query (lower = better), or null when it does not match.
 * 0 exact · 1 whole name starts with · 2 a word starts with · 3 contains. `nums` (booth / house numbers) match from the start.
 */
export function rankText(query: string, fields: (string | null | undefined)[], nums: (number | string | null | undefined)[] = []): number | null {
  const raw = query.trim().toLowerCase();
  if (!raw) return 0;
  let best: number | null = null;
  const take = (r: number) => { if (best === null || r < best) best = r; };
  if (/^\d+$/.test(raw)) {
    for (const n of nums) {
      if (n === null || n === undefined) continue;
      const s = String(n).toLowerCase();
      if (s === raw) take(0); else if (s.startsWith(raw)) take(1);
    }
  }
  const norm = plain(raw).length >= 3 ? normText : plain;
  const q = norm(raw);
  if (!q) return best;
  for (const f of fields) {
    if (!f) continue;
    const whole = norm(f);
    if (whole === q) take(0);
    else if (whole.startsWith(q)) take(1);
    else if (words(f, norm).some((w) => w.startsWith(q))) take(2);
    else if (whole.includes(q) || f.toLowerCase().includes(raw)) take(3);
  }
  return best;
}

/** Optimal string alignment distance (insert, delete, change, swap two neighbours), stopping early above `max`. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2][j - 2] + 1);
      d[i][j] = v;
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length][b.length];
}

/** Slips allowed for a query of this many letters. */
export const slipsFor = (n: number) => (n >= 7 ? 2 : n >= 4 ? 1 : 0);

/** How many slips away the query is from the start of a word (or the whole name), or null when too far. */
export function closeness(query: string, fields: (string | null | undefined)[]): number | null {
  const q = normText(query.trim());
  const max = slipsFor(q.length);
  if (!max) return null;
  let best: number | null = null;
  for (const f of fields) {
    if (!f) continue;
    for (const w of [normText(f), ...words(f)]) {
      for (const len of [q.length - 1, q.length, q.length + 1]) {
        if (len < 1 || len > w.length) continue;
        const d = distance(q, w.slice(0, len), max);
        if (d <= max && (best === null || d < best)) best = d;
      }
    }
  }
  return best;
}

/** Fewer matches than this → also offer close spellings. */
const FEW = 3;
const MAX_CLOSE = 10;

/**
 * Filter + order a list. `items` = matches (best first, ties keep the list order); `close` = close spellings
 * (only when fewer than 3 matched; show them after a "Did you mean" line).
 */
export function searchList<T>(list: readonly T[], query: string, fields: (x: T) => (string | null | undefined)[],
  nums: (x: T) => (number | string | null | undefined)[] = () => []): { items: T[]; close: T[] } {
  if (!query.trim()) return { items: [...list], close: [] };
  const ranked: { x: T; r: number; i: number }[] = [];
  const rest: T[] = [];
  list.forEach((x, i) => {
    const r = rankText(query, fields(x), nums(x));
    if (r === null) rest.push(x); else ranked.push({ x, r, i });
  });
  ranked.sort((a, b) => a.r - b.r || a.i - b.i);
  const items = ranked.map((y) => y.x);
  if (items.length >= FEW || /^\d+$/.test(query.trim())) return { items, close: [] };
  const close = rest
    .map((x, i) => ({ x, i, d: closeness(query, fields(x)) }))
    .filter((y): y is { x: T; i: number; d: number } => y.d !== null)
    .sort((a, b) => a.d - b.d || a.i - b.i)
    .slice(0, MAX_CLOSE)
    .map((y) => y.x);
  return { items, close };
}

/** Both lists in one (matches first, then close spellings) — for lists without a "Did you mean" line. */
export function searchAll<T>(list: readonly T[], query: string, fields: (x: T) => (string | null | undefined)[],
  nums?: (x: T) => (number | string | null | undefined)[]): T[] {
  const r = searchList(list, query, fields, nums);
  return [...r.items, ...r.close];
}
