/** Team calendar API (spec booth-issues-events-colours B3). Admins only (volunteers get an empty list, phones-meetings-search A5). */
import { http } from './http';

export const EVENT_KINDS = ['personal', 'outreach', 'rally', 'door_to_door', 'other'] as const;
export const REMIND_OPTIONS = [0, 15, 60, 1440] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export type PlaceLevel = 'assembly' | 'zone' | 'booth' | 'village' | 'block' | 'area';
export type EventPlaceIn =
  | { level: 'assembly' } | { level: 'zone'; zoneId: string } | { level: 'booth'; booth: number } | { level: 'village'; village: string }
  | { level: 'block'; block: string } | { level: 'area'; area: string };

export interface TeamEvent {
  id: string; kind: EventKind; title: string; startsAt: string; endsAt: string;
  place: { level: PlaceLevel; zoneId: string | null; zoneName: string | null; booth: number | null; village: string | null; block?: string | null; area?: string | null };
  /** spec trend-meetings-places A2: set when cancelled (summary lists only). */
  cancelledAt?: string;
  contactName: string; contactPhone: string; remindMin: number; notes: string | null; updatedAt: string;
}
export interface NewEvent {
  kind: EventKind; title: string; startsAt: string; endsAt: string; place: EventPlaceIn;
  contactName: string; contactPhone: string; remindMin: number; notes?: string;
}

export type MeetingStatus = 'scheduled' | 'completed' | 'cancelled';
export type MeetingPlace = { zone?: string; block?: string; area?: string; booth?: number };
export interface MeetingSummary { scheduled: number; completed: number; cancelled: number; items?: TeamEvent[] }
const qs = (f: Record<string, string | number | undefined>) => {
  const p = Object.entries(f).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
  return p.length ? `?${p.join('&')}` : '';
};
const base = (mid: string) => `/v1/m/${mid}/events`;
export const eventsApi = {
  list: (mid: string, from: string, to: string) => http.get<{ events: TeamEvent[]; canEdit: boolean }>(`${base(mid)}?from=${from}&to=${to}`),
  create: (mid: string, b: NewEvent) => http.post<TeamEvent>(base(mid), b),
  update: (mid: string, id: string, p: Partial<Omit<NewEvent, 'notes'>> & { notes?: string | null }) => http.patch<TeamEvent>(`${base(mid)}/${id}`, p),
  cancel: (mid: string, id: string) => http.del<{ ok: boolean }>(`${base(mid)}/${id}`),
  /** spec phones-meetings-search A3: delete (any meeting, also past / cancelled); gone from lists and counts. */
  remove: (mid: string, id: string) => http.del<{ ok: boolean }>(`${base(mid)}/${id}?hard=1`),
  /** spec trend-meetings-places A1/B1: counts for a place; `list` adds those meetings. */
  summary: (mid: string, f: MeetingPlace & { list?: MeetingStatus }) =>
    http.get<MeetingSummary>(`${base(mid)}/summary${qs(f)}`),
};
