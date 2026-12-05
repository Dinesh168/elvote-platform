/** Pure helpers for the team calendar (spec booth-issues-events-colours A5/A6/V3). Days are India days (IST, +05:30). */
import type { EventKind, PlaceLevel, TeamEvent } from '@/api/eventsApi';
import { eventKindColour } from '@/design/tokens';

const IST_MS = 330 * 60_000;
const pad = (n: number) => String(n).padStart(2, '0');

/** "YYYY-MM-DD" of an instant in India time. */
export function dayKey(iso: string | Date) {
  const d = new Date((typeof iso === 'string' ? Date.parse(iso) : iso.getTime()) + IST_MS);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
/** "HH:MM" (24 h) of an instant in India time. */
export function hhmm(iso: string) {
  const d = new Date(Date.parse(iso) + IST_MS);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
/** ISO instant for an India day + "HH:MM". */
export function istDateTime(day: string, time: string) {
  return new Date(Date.parse(`${day}T${time}:00.000Z`) - IST_MS).toISOString();
}
export function addDays(day: string, n: number) {
  const d = new Date(Date.parse(`${day}T00:00:00.000Z`) + n * 86_400_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** 6 weeks × 7 days, Monday first, for month `m` (0–11) of `y`. */
export function monthGrid(y: number, m: number) {
  const first = Date.UTC(y, m, 1);
  const lead = (new Date(first).getUTCDay() + 6) % 7; // Monday = 0
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(first + (i - lead) * 86_400_000);
    return { key: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, day: d.getUTCDate(), inMonth: d.getUTCMonth() === m };
  });
}

export function byDay(events: TeamEvent[]) {
  const m = new Map<string, TeamEvent[]>();
  for (const e of [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
    const k = dayKey(e.startsAt);
    m.set(k, [...(m.get(k) ?? []), e]);
  }
  return m;
}

/** First event today that has not ended yet (Home "Today" line). */
export function todayFirst(events: TeamEvent[], now = new Date()) {
  const today = dayKey(now);
  return [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .find((e) => dayKey(e.startsAt) === today && Date.parse(e.endsAt) > now.getTime()) ?? null;
}

/** 15-minute steps for the time pickers. */
export const TIMES = Array.from({ length: 96 }, (_, i) => `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`);

export function timeLabel(t: string) {
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
}

export type EventErrors = Partial<Record<'title' | 'end' | 'contactName' | 'contactPhone' | 'place', true>>;
export function validEvent(f: { title: string; day: string; start: string; end: string; contactName: string; contactPhone: string; placeOk: boolean }): EventErrors {
  const e: EventErrors = {};
  const tl = f.title.trim().length;
  if (tl < 3 || tl > 120) e.title = true;
  if (!(f.end > f.start)) e.end = true;
  const cn = f.contactName.trim().length;
  if (cn < 2 || cn > 80) e.contactName = true;
  if (!/^[6-9]\d{9}$/.test(f.contactPhone.replace(/\D/g, '').slice(-10)) || f.contactPhone.replace(/\D/g, '').length < 10) e.contactPhone = true;
  if (!f.placeOk) e.place = true;
  return e;
}

/** Type colour (dots + icon squares) and icon. Words always go with them. */
export const KIND_COLOR: Record<EventKind, string> = eventKindColour;
export const KIND_ICON: Record<EventKind, string> = {
  personal: 'person', outreach: 'megaphone', rally: 'flag', door_to_door: 'home', other: 'calendar',
};

/**
 * spec trend-meetings-places A8: map colour of a booth from its completed meetings vs the top booth. Green = at most
 * 30% below the top, orange = more than 30% below, red = more than 50% below (or none). Top 0 → 'na' (grey).
 */
export type MeetingTone = 'good' | 'mid' | 'low' | 'na';
export function meetingTone(n: number, top: number): MeetingTone {
  if (top <= 0) return 'na';
  const r = n / top;
  return r >= 0.7 ? 'good' : r >= 0.5 ? 'mid' : 'low';
}

// ---------- spec schedule-date-remind ----------
/** S1: a day can be picked when it is between min and max (both "YYYY-MM-DD", inclusive). */
/**
 * spec dash-menu-text M1: "Where" for a meeting = Area (when the assembly has 2+ areas) or Booth. Editing an older meeting
 * set for the whole assembly, a zone, a block or a village keeps that place as the first option.
 */
export function meetingLevels({ areas, editLevel }: { areas: number; editLevel?: PlaceLevel }): PlaceLevel[] {
  const base: PlaceLevel[] = [...(areas >= 2 ? ['area' as const] : []), 'booth'];
  return editLevel && !base.includes(editLevel) ? [editLevel, ...base] : base;
}

export const canPick = (day: string, min: string, max: string) => day >= min && day <= max;
/** S1: meetings can be scheduled at most this many days ahead (server allows a 62-day calendar window). */
export const MAX_AHEAD_DAYS = 62;
/** S2: when the reminder goes off (ISO), or null for "no reminder". */
export function reminderAt(day: string, start: string, remindMin: number): string | null {
  if (!remindMin) return null;
  return new Date(Date.parse(istDateTime(day, start)) - remindMin * 60_000).toISOString();
}
/** S2: the reminder time has already passed (it would never be sent). */
export const reminderPast = (day: string, start: string, remindMin: number, now = Date.now()) => {
  const at = reminderAt(day, start, remindMin);
  return at !== null && Date.parse(at) < now;
};
