/**
 * spec task-visits V2: visits for one task. The server's list (task.visited) plus visits made on this phone that may not
 * be sent yet (kept on the device, so Done shows at once and offline). Each task has its own list.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Task } from '@/api/types';
import { durable } from '@/lib/durable';

interface LocalVisits { byTask: Record<string, string[]>; add: (taskId: string, voterId: string) => void }
export const useLocalVisits = create<LocalVisits>()(persist((set) => ({
  byTask: {},
  add: (taskId, voterId) => set((s) => ({ byTask: { ...s.byTask, [taskId]: [...new Set([...(s.byTask[taskId] ?? []), voterId])] } })),
}), { name: 'elvote.taskVisits.v1', storage: createJSONStorage(() => durable), version: 1, partialize: (s) => ({ byTask: s.byTask }) }));

/** True for tasks tracked by their own visits (new tasks); older tasks keep "has a group". */
export const tracksVisits = (task: Task | null | undefined) => task?.mode === 'visits';

/** The task with its server visits joined to this phone's visits. */
export function withVisits(task: Task, local = useLocalVisits.getState().byTask): Task {
  if (!tracksVisits(task)) return task;
  return { ...task, visited: [...new Set([...(task.visited ?? []), ...(local[task.id] ?? [])])] };
}

export const isVisited = (task: Task | null | undefined, voterId: string) => !!task && tracksVisits(task) && (task.visited ?? []).includes(String(voterId));
