/** TC-EV-11, TC-EV-12 (docs/test-cases/booth-issues-events-colours.md). */
import { byDay, dayKey, istDateTime, monthGrid, todayFirst, validEvent, KIND_COLOR } from './logic';
import type { TeamEvent } from '@/api/eventsApi';

const ev = (id: string, startsAt: string, endsAt: string, kind: TeamEvent['kind'] = 'outreach'): TeamEvent => ({
  id, kind, title: 'Meet', startsAt, endsAt, contactName: 'Ravi', contactPhone: '9876543210', remindMin: 60, notes: null, updatedAt: startsAt,
  place: { level: 'assembly', zoneId: null, zoneName: null, booth: null, village: null },
});

describe('monthGrid (TC-EV-11)', () => {
  it('starts on Monday and has 6 full weeks', () => {
    const g = monthGrid(2026, 11); // December 2026; 1 Dec is a Tuesday
    expect(g).toHaveLength(42);
    expect(g[0]).toEqual({ key: '2026-11-30', day: 30, inMonth: false });
    expect(g[1]).toEqual({ key: '2026-12-01', day: 1, inMonth: true });
    expect(g.filter((d) => d.inMonth)).toHaveLength(31);
  });
});

describe('IST days', () => {
  it('dayKey uses India time', () => {
    expect(dayKey('2026-12-03T20:00:00.000Z')).toBe('2026-12-04'); // 01:30 IST next day
    expect(dayKey('2026-12-03T10:00:00.000Z')).toBe('2026-12-03');
  });
  it('istDateTime builds an ISO time from an IST day + HH:MM', () => {
    expect(istDateTime('2026-12-04', '17:00')).toBe('2026-12-04T11:30:00.000Z');
  });
  it('byDay groups events per IST day, sorted by time', () => {
    const m = byDay([ev('b', '2026-12-04T11:30:00.000Z', '2026-12-04T12:30:00.000Z'), ev('a', '2026-12-04T04:30:00.000Z', '2026-12-04T05:30:00.000Z')]);
    expect(m.get('2026-12-04')!.map((e) => e.id)).toEqual(['a', 'b']);
  });
  it('todayFirst returns the next event of today that has not ended', () => {
    const now = new Date('2026-12-04T06:00:00.000Z');
    const list = [ev('past', '2026-12-04T03:00:00.000Z', '2026-12-04T04:00:00.000Z'), ev('next', '2026-12-04T11:30:00.000Z', '2026-12-04T12:30:00.000Z')];
    expect(todayFirst(list, now)?.id).toBe('next');
    expect(todayFirst([], now)).toBeNull();
  });
});

describe('validEvent (TC-EV-12)', () => {
  const ok = { title: 'Ward meet', day: '2026-12-04', start: '17:00', end: '18:00', contactName: 'Ravi', contactPhone: '9876543210', placeOk: true };
  it('accepts a good event', () => expect(validEvent(ok)).toEqual({}));
  it('flags each bad field', () => {
    expect(validEvent({ ...ok, title: 'ab' }).title).toBeTruthy();
    expect(validEvent({ ...ok, end: '16:00' }).end).toBeTruthy();
    expect(validEvent({ ...ok, contactPhone: '12345' }).contactPhone).toBeTruthy();
    expect(validEvent({ ...ok, contactName: 'R' }).contactName).toBeTruthy();
    expect(validEvent({ ...ok, placeOk: false }).place).toBeTruthy();
  });
});

it('every kind has a colour', () => {
  for (const k of ['personal', 'outreach', 'rally', 'door_to_door', 'other'] as const) expect(KIND_COLOR[k]).toMatch(/^#[0-9A-F]{6}$/i);
});
