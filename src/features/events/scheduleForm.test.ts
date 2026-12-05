/** TC-SD-1..3 (docs/test-cases/schedule-date-remind.md). */
import { canPick, hhmm, dayKey, reminderAt, reminderPast } from './logic';

describe('S1 date calendar', () => {
  it('TC-SD-1 only days from today to the last allowed day can be picked', () => {
    expect(canPick('2026-12-04', '2026-12-04', '2027-02-03')).toBe(true);
    expect(canPick('2026-12-03', '2026-12-04', '2027-02-03')).toBe(false);
    expect(canPick('2027-02-04', '2026-12-04', '2027-02-03')).toBe(false);
  });
});

describe('S2 reminder', () => {
  it('TC-SD-2 reminder time is the start minus the chosen gap, in India time', () => {
    const at = reminderAt('2026-12-05', '10:00', 60)!;
    expect(dayKey(at)).toBe('2026-12-05');
    expect(hhmm(at)).toBe('09:00');
    expect(hhmm(reminderAt('2026-12-05', '10:00', 1440)!)).toBe('10:00');
    expect(dayKey(reminderAt('2026-12-05', '10:00', 1440)!)).toBe('2026-12-04');
    expect(reminderAt('2026-12-05', '10:00', 0)).toBeNull();
  });
  it('TC-SD-3 a reminder time already passed is flagged', () => {
    const now = Date.parse('2026-12-04T10:00:00+05:30');
    expect(reminderPast('2026-12-05', '09:00', 1440, now)).toBe(true); // 1 day before = 4 Dec 9:00, already gone
    expect(reminderPast('2026-12-05', '11:00', 1440, now)).toBe(false);
    expect(reminderPast('2026-12-05', '09:00', 0, now)).toBe(false);
  });
});
