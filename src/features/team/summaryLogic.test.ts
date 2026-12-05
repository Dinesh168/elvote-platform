/** TC-VS-15 (docs/test-cases/volunteer-summary.md): task timing and percentages. */
import { dayNum, hasWork, pct, taskWhen } from './summaryLogic';

describe('volunteer summary helpers', () => {
  it('pct rounds and is 0 when there is nothing to do', () => {
    expect(pct(20, 50)).toBe(40);
    expect(pct(1, 3)).toBe(33);
    expect(pct(5, 0)).toBe(0);
  });

  it('taskWhen: ended, not started, days left', () => {
    const today = '2026-12-05';
    expect(taskWhen({ status: 'completed', startsOn: '2026-11-01', daysLeft: 0 }, today)).toEqual({ key: 'vsum.ended' });
    expect(taskWhen({ status: 'not_started', startsOn: '2026-12-12', daysLeft: 10 }, today)).toEqual({ key: 'vsum.starts', date: '2026-12-12' });
    expect(taskWhen({ status: 'ongoing', startsOn: '2026-12-01', daysLeft: 5 }, today)).toEqual({ key: 'vsum.daysLeft', n: 5 });
    expect(taskWhen({ status: 'ongoing', startsOn: '2026-12-01', daysLeft: 0 }, today)).toEqual({ key: 'vsum.lastDay' });
  });

  it('hasWork is false when every count is 0', () => {
    const zero = { voters: 0, houses: 0, our: 0, target: 0, opp: 0, phones: 0, moved: 0, died: 0, notFound: 0, needsHelp: 0, lastActiveAt: null };
    expect(hasWork(zero)).toBe(false);
    expect(hasWork({ ...zero, phones: 1 })).toBe(true);
  });

  it('dayNum gives the day of the month for chart labels', () => {
    expect(dayNum('2026-12-05')).toBe('5');
    expect(dayNum('2026-11-30')).toBe('30');
  });
});
