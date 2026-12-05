/**
 * spec message-volunteers: rules of the one "Message volunteers" page. "Send to" (whole assembly / blocks / zones / booths /
 * volunteers) + a multi-pick of which ones + "Only quiet volunteers" → the volunteers who get it.
 */
import type { TFunction } from 'i18next';
import { MAX_TEXT } from '@/features/notifications/logic';

export interface Vol { membershipId: string; userId: string; name: string; booths: number[]; quiet: boolean; days: number | null }
export type From = 'team' | 'quiet' | 'place';
export interface Place { view: 'zone' | 'block' | 'area'; key?: string; booth?: number }
export interface PlaceRow { no: number; zoneId?: string | null; block?: string | null; area?: string | null }
export type Kind = 'all' | 'blocks' | 'zones' | 'booths' | 'people';
export const KINDS: Kind[] = ['all', 'blocks', 'zones', 'booths', 'people'];

/** M4: the six ready-made messages, in page order. */
export const MESSAGES = ['booth_needs_you', 'days_left', 'call_me', 'team_meeting', 'send_work', 'thanks'] as const;
export type Message = (typeof MESSAGES)[number];

/** The booths of a place; null = the whole assembly. */
export function placeBooths(rows: PlaceRow[], p: Place | null): Set<number> | null {
  if (!p || (!p.booth && !p.key)) return null;
  if (p.booth) return new Set([p.booth]);
  const col = (r: PlaceRow) => (p.view === 'zone' ? r.zoneId : p.view === 'block' ? r.block : r.area);
  return new Set(rows.filter((r) => col(r) === p.key).map((r) => r.no));
}

export const inPlace = (v: Vol, booths: Set<number> | null) => !booths || v.booths.some((b) => booths.has(b));

/** Booths of the picked blocks / zones / booths. */
export function pickedBooths(rows: PlaceRow[], kind: Kind, picked: string[]): Set<number> | null {
  const p = new Set(picked);
  if (kind === 'blocks') return new Set(rows.filter((r) => r.block && p.has(r.block)).map((r) => r.no));
  if (kind === 'zones') return new Set(rows.filter((r) => r.zoneId && p.has(r.zoneId)).map((r) => r.no));
  if (kind === 'booths') return new Set(picked.map(Number));
  return null;
}

/** M2/W5: membership ids of the volunteers who get the message. */
export function recipients(vols: Vol[], rows: PlaceRow[], kind: Kind, picked: string[], quietOnly: boolean): string[] {
  const p = new Set(picked);
  const booths = pickedBooths(rows, kind, picked);
  return vols
    .filter((v) => (kind === 'all' ? true : kind === 'people' ? p.has(v.membershipId) : inPlace(v, booths ?? new Set())))
    .filter((v) => !quietOnly || v.quiet)
    .map((v) => v.membershipId);
}

/** W4: where the page was opened → the starting "Send to", picks and quiet tick. */
export function initialChoice(from: From, place: Place | null, vols: Vol[], rows: PlaceRow[]): { kind: Kind; picked: string[]; quiet: boolean } {
  const quiet = from === 'quiet';
  if (place?.booth) return { kind: 'booths', picked: [String(place.booth)], quiet };
  if (place?.key && place.view === 'block') return { kind: 'blocks', picked: [place.key], quiet };
  if (place?.key && place.view === 'zone') return { kind: 'zones', picked: [place.key], quiet };
  if (place?.key && place.view === 'area') {
    const b = placeBooths(rows, place);
    return { kind: 'people', picked: vols.filter((v) => inPlace(v, b) && (!quiet || v.quiet)).map((v) => v.membershipId), quiet };
  }
  return { kind: 'all', picked: [], quiet };
}

/** A "Select all" box: all ticked → untick them all; otherwise tick them all. */
export function toggleAll(ticked: Set<string>, ids: string[]): Set<string> {
  const n = new Set(ticked);
  const all = ids.length > 0 && ids.every((id) => n.has(id));
  for (const id of ids) {
    if (all) n.delete(id);
    else n.add(id);
  }
  return n;
}
export const tickState = (ticked: Set<string>, ids: string[]): 'none' | 'some' | 'all' => {
  const k = ids.filter((id) => ticked.has(id)).length;
  return k === 0 ? 'none' : k === ids.length ? 'all' : 'some';
};

/** M5: why Send is off (null = ready). `due` = recipients minus those messaged in the last 12 hours. */
export function whyOff(o: { ticked: number; due: number | undefined; message: Message | null; text: string; left: number | undefined }):
  'pick' | 'write' | 'long' | 'limit' | 'recent' | null {
  if (!o.ticked) return 'pick';
  if (o.left === 0) return 'limit';
  if (!o.message) {
    const n = o.text.trim().length;
    if (!n) return 'write';
    if (n > MAX_TEXT) return 'long';
  }
  if (o.due === 0) return 'recent';
  return null;
}

/** spec message-one-page R4: "Sent to 20 · 15 on their phone · 5 only in the app". */
export function deliveryLine(t: TFunction, sent: number, phones: number, appOnly: number): string {
  return [t('mv.deliverySent', { count: sent }), t('mv.deliveryPhone', { n: phones }), ...(appOnly ? [t('mv.deliveryApp', { n: appOnly })] : [])].join(' · ');
}
