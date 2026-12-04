/**
 * spec easy-redesign O2/A1/A2: an admin page's place (whole assembly, a zone or area, a booth, a section) travels in
 * the route params, so every page keeps its own place and Back returns to the page exactly as it was.
 */
import { useQuery } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { createContext, useContext } from 'react';
import { adminApi, type BoothRow, type BoothStats } from '@/api/adminApi';
import { ApiError } from '@/api/http';
import { useActiveMembership } from '@/stores/session';
import type { BoothStatRow } from '../logic';

/** spec block-ac50-meta K2: Zone (made by the admin), Block and Area (from the booth data). */
export type GroupView = 'zone' | 'block' | 'area';
export const GROUP_VIEWS: GroupView[] = ['zone', 'block', 'area'];
export interface Scope { view: GroupView; key?: string; booth?: number; sec?: string }
export type ScopeParams = { view?: string; key?: string; booth?: string; sec?: string };

export function scopeFromParams(p: ScopeParams): Scope {
  const n = Number(p.booth);
  return { view: p.view === 'area' || p.view === 'block' ? p.view : 'zone', key: p.key || undefined, booth: Number.isInteger(n) && n > 0 ? n : undefined, sec: p.sec || undefined };
}
export function scopeParams(s: Scope): Record<string, string> {
  const o: Record<string, string> = { view: s.view };
  if (s.key) o.key = s.key;
  if (s.booth) o.booth = String(s.booth);
  if (s.sec) o.sec = s.sec;
  return o;
}

/** Booth rows of the team for a zone / area (the booth itself is picked from these on the phone). */
export function useBoothStats(s: Pick<Scope, 'view' | 'key'>) {
  const mid = useActiveMembership()?.id ?? '';
  const zone = s.view === 'zone' ? s.key : undefined;
  const area = s.view === 'area' ? s.key : undefined;
  const block = s.view === 'block' ? s.key : undefined;
  return useQuery({
    queryKey: ['bstats', mid, zone ?? '', area ?? '', block ?? ''],
    queryFn: () => boothStatsOrTable(mid, zone, area, block),
    enabled: !!mid,
    refetchInterval: 60_000,
  });
}
/**
 * Older servers (before easy-redesign B2) have no booth-stats: fall back to the booth table (fewer numbers; the rest
 * show 0) so the app keeps working until the server is updated. spec admin-fixes-r1 A9: zone ids come from /zones
 * (the booth table only has zone names, and the server wants the id), and the zone / area filter is applied here.
 */
async function boothStatsOrTable(mid: string, zone?: string, area?: string, block?: string): Promise<BoothStats> {
  try {
    return await adminApi.boothStats(mid, { zone, area, block });
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 404) throw e;
    const [table, zones] = await Promise.all([adminApi.boothTable(mid), adminApi.zones(mid).then((z) => z.zones).catch(() => [])]);
    return fallbackStats(table, zones, zone, area, block);
  }
}

export function fallbackStats(table: BoothRow[], zones: { id: string; name: string; booths: number[] }[], zone?: string, area?: string, block?: string): BoothStats {
  const zoneOf = new Map<number, { id: string; name: string }>();
  for (const z of zones) for (const no of z.booths) zoneOf.set(no, { id: z.id, name: z.name });
  const zero = { moved: 0, ourMobile: 0, targetMobile: 0, oppMobile: 0, housesWithMobile: 0, ourHouses: 0, targetHouses: 0, oppHouses: 0, firstTime: 0, young: 0, mid: 0,
    senior: 0, male: 0, female: 0, third: 0, helpNeeded: 0, voted: 0, ourVoted: 0, targetVoted: 0, oppVoted: 0, helpVoted: 0, died: 0, notFound: 0, metToday: 0, lastMargin: null };
  const booths = table.map((b) => {
    const z = zoneOf.get(b.no);
    return { ...zero, no: b.no, name: b.name, area: b.area ?? null, block: b.block ?? null, zoneId: z?.id ?? null, zone: z?.name ?? b.zone, lat: null, lng: null, total: b.total, met: b.met,
      our: b.our, target: b.target, opp: b.opp, withMobile: b.withMobile, houses: b.houses, housesVisited: b.housesVisited, volunteers: b.workers };
  }).filter((b) => (!zone || b.zoneId === zone) && (!area || b.area === area) && (!block || b.block === block));
  return { booths: booths as BoothStats['booths'], days: [] };
}

/** All booths of the assembly (zone and area names for the pickers). */
export const useAllBoothStats = () => useBoothStats({ view: 'zone' });

/** The booth's key in a view (zone id, block or area in English) — also used to filter booths. */
export const groupKey = (r: Pick<BoothStatRow, 'zoneId' | 'area' | 'block'>, view: GroupView) => (view === 'zone' ? r.zoneId : view === 'block' ? r.block : r.area) ?? null;
/** `regional`: names in the regional script when the booth data has them (key stays English). */
export function groupsOf(rows: BoothStatRow[], view: GroupView, regional = false): { key: string; name: string; booths: number }[] {
  const m = new Map<string, { name: string; booths: number }>();
  for (const r of rows) {
    const key = groupKey(r, view);
    const name = view === 'zone' ? r.zone : view === 'block' ? (regional && r.blockLocal) || r.block : (regional && r.areaLocal) || r.area;
    if (!key || !name) continue;
    const cur = m.get(key);
    if (cur) cur.booths += 1;
    else m.set(key, { name, booths: 1 });
  }
  return [...m.entries()].map(([key, x]) => ({ key, ...x })).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

export function scopeName(t: TFunction, s: Scope, all: BoothStatRow[], regional = false): string {
  if (s.booth) return s.sec ? t('easy.boothSec', { no: s.booth, sec: s.sec }) : t('easy.boothNo', { no: s.booth });
  if (s.key) {
    const g = groupsOf(all, s.view, regional).find((x) => x.key === s.key);
    return g ? (s.view === 'area' ? t('easy.areaName', { name: g.name }) : s.view === 'block' ? t('easy.blockName', { name: g.name }) : g.name) : s.key;
  }
  return t('easy.wholeAc');
}

/** Each admin tab has its own page stack; pages push into the stack they are in. */
export interface AdminRoutes { place: string; booths: string; voters: string; house: string; matrix: string; daily: string }
export const DASH_ROUTES: AdminRoutes = { place: '/admin/place', booths: '/admin/booths', voters: '/admin/avoters', house: '/admin/ahouse', matrix: '/admin/d-matrix', daily: '/admin/d-daily' };
export const REPORT_ROUTES: AdminRoutes = { place: '/admin/r-place', booths: '/admin/r-booths', voters: '/admin/r-voters', house: '/admin/r-house', matrix: '/admin/r-matrix', daily: '/admin/r-daily' };
export const AdminRoutesCtx = createContext<AdminRoutes>(DASH_ROUTES);
export const useAdminRoutes = () => useContext(AdminRoutesCtx);
