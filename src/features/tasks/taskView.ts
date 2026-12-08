/**
 * spec task-marking TM1/TM2: which voters a task shows and counts.
 * - The list: voters of the task; in a visits task only the chosen tab (To visit / Done), unless a group chip is picked.
 * - The voter just marked (kept) stays until its card closes, even if it no longer fits.
 * - The counts at the top: every voter of the task, visited or not.
 */
import type { Task, Voter } from '@/api/types';
import { matchesTask } from '@/features/voters/nextVoter';
import { isVisited, tracksVisits } from './visits';

export type VisitTab = 'todo' | 'done';

/** The To visit / Done switch applies only to a visits task with the All chip. */
export const showTabs = (task: Task | null, groupPicked: boolean) => tracksVisits(task) && !groupPicked;

export function inTaskView(v: Voter, task: Task | null, tab: VisitTab, groupPicked: boolean): boolean {
  if (!matchesTask(v, task)) return false;
  if (!showTabs(task, groupPicked)) return true;
  return (tab === 'done') === isVisited(task, v.id);
}

export const taskList = (voters: Voter[], task: Task | null, tab: VisitTab, groupPicked: boolean, keepId: string | null) =>
  voters.filter((v) => v.id === keepId || inTaskView(v, task, tab, groupPicked));

export const taskBase = (voters: Voter[], task: Task | null, keepId: string | null) =>
  voters.filter((v) => v.id === keepId || matchesTask(v, task));

/** The kept voter's card says it will leave the list when it no longer fits the task view. */
export const willLeave = (v: Voter, task: Task | null, tab: VisitTab, groupPicked: boolean) => !inTaskView(v, task, tab, groupPicked);

/**
 * spec task-marking TM6: a task opens as its own page in the Home stack (Back = Tasks), never inside the Voters tab.
 */
export function taskLink(taskId: string, openId: string | undefined, from: string) {
  return { pathname: '/h-list' as const, params: { task: taskId, ...(openId ? { open: openId } : {}), from } };
}

/** spec task-marking TM7: only the pushed task page works inside a task; the Voters tab ignores a task link value. */
export const taskIdFor = (pushed: boolean | undefined, param: string | undefined): string | null => (pushed && param ? param : null);
