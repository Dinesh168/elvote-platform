/** spec trend-meetings-places A5: the Trend place drop-downs. */
import type { Strength, Trend, TrendChild, TrendLevel, TrendPlaces } from '@/api/adminApi';

export type PlaceKind = 'assembly' | 'zone' | 'block' | 'area' | 'booth';
const LIST: Record<Exclude<PlaceKind, 'assembly'>, keyof TrendPlaces> = { zone: 'zones', block: 'blocks', area: 'areas', booth: 'booths' };

/** Whole assembly first, then only the kinds this assembly has (Area needs at least 2 areas). */
export function placeKinds(p: TrendPlaces | undefined): PlaceKind[] {
  if (!p) return ['assembly'];
  const out: PlaceKind[] = ['assembly'];
  if (p.zones.length) out.push('zone');
  if (p.blocks.length) out.push('block');
  if (p.areas.length >= 2) out.push('area');
  if (p.booths.length) out.push('booth');
  return out;
}

/** The second drop-down's choices for a kind (regional name when asked and known). */
export function placeOptions(p: TrendPlaces | undefined, kind: PlaceKind, regional = false): { value: string; label: string }[] {
  if (!p || kind === 'assembly') return [];
  return p[LIST[kind]].map((x) => ({ value: x.key, label: (regional && x.local) || x.name }));
}

/** spec trend-booths R1: the bottom list — booths for the whole assembly (zones before), else the place's own rows. */
export const bottomRows = (d: Trend, top: boolean): TrendChild[] => (top && d.booths ? d.booths : d.children);

/** spec trend-booths R3: chip counts. */
export function strengthCounts(rows: TrendChild[]): Record<'all' | Strength, number> {
  const n = { all: rows.length, S: 0, M: 0, W: 0 };
  for (const r of rows) if (r.strength) n[r.strength]++;
  return n;
}

/** Where a child row opens: zone / block / area / village rows → booth; assembly rows → zone (uuid / 'none') or booth. */
export function nextLevel(level: TrendLevel, key: string): TrendLevel {
  if (level === 'assembly') return /^[0-9a-f-]{36}$/i.test(key) || key === 'none' ? 'zone' : 'booth';
  if (level === 'village' && !/^\d+$/.test(key)) return 'village';
  return 'booth';
}
