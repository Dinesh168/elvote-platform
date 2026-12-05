/** spec drive-places: small helpers for the task form and task list. */
import type { TFunction } from 'i18next';

export type DriveScope = 'all' | 'zones' | 'blocks' | 'areas' | 'booths';
export interface Covered { no: number; task: string; endsOn: string }

/** D3: picked booths (as strings) that a running task of this type already covers, in pick order. */
export const leftOutBooths = (picked: string[], covered: Covered[]): number[] => {
  const c = new Set(covered.map((x) => x.no));
  return picked.map(Number).filter((n) => c.has(n));
};

const KIND: Record<Exclude<DriveScope, 'all'>, string> = { zones: 'zone', blocks: 'block', areas: 'area', booths: 'booth' };

/** D2: "Blocks: Ghanoli, Nuhon" (first 6 names, then +N); whole assembly → "All booths". */
export function scopeLine(t: TFunction | ((k: string, o?: Record<string, unknown>) => string), kind: string | undefined, names: string[]): string {
  if (!kind || kind === 'all') return t('admin.allBooths');
  const label = t(`trend.kind.${KIND[kind as Exclude<DriveScope, 'all'>] ?? 'booth'}`);
  if (!names.length) return label;
  return `${label}: ${names.slice(0, 6).join(', ')}${names.length > 6 ? ` +${names.length - 6}` : ''}`;
}
