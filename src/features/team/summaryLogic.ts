/** spec volunteer-summary: small pure helpers for the volunteer summary sheet. */
import type { SummaryTask, SummaryWork } from '@/api/adminApi';

/** Whole-number percentage; 0 when there is nothing to do. */
export const pct = (done: number, total: number) => (total > 0 ? Math.round((done / total) * 100) : 0);

/** What to say about a drive's timing (an i18n key plus its values). */
export function taskWhen(t: Pick<SummaryTask, 'status' | 'startsOn' | 'daysLeft'>, _today?: string):
  { key: 'vsum.ended' } | { key: 'vsum.starts'; date: string } | { key: 'vsum.daysLeft'; n: number } | { key: 'vsum.lastDay' } {
  if (t.status === 'completed') return { key: 'vsum.ended' };
  if (t.status === 'not_started') return { key: 'vsum.starts', date: t.startsOn };
  return t.daysLeft > 0 ? { key: 'vsum.daysLeft', n: t.daysLeft } : { key: 'vsum.lastDay' };
}

/** True when the person did anything in the period. */
export const hasWork = (w: SummaryWork) =>
  [w.voters, w.houses, w.our, w.target, w.opp, w.phones, w.moved, w.died, w.notFound, w.needsHelp].some((n) => n > 0);

/** Day of the month ("5") for a YYYY-MM-DD chart label. */
export const dayNum = (day: string) => String(Number(day.slice(8, 10)));
