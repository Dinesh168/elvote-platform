/** Pure helpers for booth issues (spec issues), unit-tested in logic.test.ts. */
import type { IssueCategory, IssueStatus } from '@/api/issuesApi';
import type { Tone } from '@/design/components';

export const CATEGORY_ICON: Record<IssueCategory, string> = {
  road: 'car', water: 'water', electricity: 'flash', sanitation: 'trash', health: 'medkit', welfare: 'wallet', other: 'ellipsis-horizontal-circle',
};
/** Same colour key as everywhere: red = needs action, amber = in progress, green = done. Words go with colours. */
export const STATUS_TONE: Record<IssueStatus, Tone> = { open: 'opp', in_progress: 'target', resolved: 'our' };

export const validTitle = (s: string) => {
  const n = s.trim().length;
  return n >= 3 && n <= 120;
};

/** spec booth-issues-events-colours A1: booth card = counts + the 3 newest issues not fixed yet. */
export function boothSummary<T extends { status: IssueStatus; createdAt: string }>(issues: T[], counts?: Record<IssueStatus, number>) {
  const top = issues.filter((x) => x.status !== 'resolved').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  return { counts: counts ?? { open: 0, in_progress: 0, resolved: 0 }, top };
}
