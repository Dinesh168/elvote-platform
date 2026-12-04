/**
 * Offline queue for new booth issues (spec issues O3). An issue is saved here first and shown at once; the sync engine
 * sends it (the phone-made id makes a resend harmless). A permanent refusal moves it to `problems`
 * with the server's message. Nothing is dropped silently.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { NewIssue } from '@/api/issuesApi';
import { durable } from '@/lib/durable';

export const ISSUE_OUTBOX_KEY = 'elvote.issues.v1';

export interface QueuedIssue {
  mid: string;
  issue: NewIssue;
  /** Who reported it (for the list before the server answers). */
  by: string;
}
export interface IssueProblem { item: QueuedIssue; code: string; message: string; at: string }

export interface Sender {
  create: (mid: string, issue: NewIssue) => Promise<unknown>;
}
type Err = { status?: number; code?: string; message?: string };
/** No answer from the server (no internet, server down, signed out): keep the item and try later. */
// 403 paused (disabled volunteer) is permanent: it goes to problems (spec disable-volunteer D1).
const retryLater = (e: Err) => !e.status || e.status >= 500 || e.status === 401 || e.status === 429;

interface State {
  items: QueuedIssue[];
  problems: IssueProblem[];
  draining: boolean;
  add: (q: QueuedIssue) => void;
  /** Sends everything in order. Returns how many issues were confirmed. Never throws. */
  drain: (send: Sender) => Promise<number>;
  dismiss: (id: string) => void;
  retry: (id: string) => void;
}

export const useIssueOutbox = create<State>()(
  persist(
    (set, get) => ({
      items: [],
      problems: [],
      draining: false,
      add: (q) => set((s) => ({ items: [...s.items.filter((x) => x.issue.id !== q.issue.id), q] })),
      drain: async (send) => {
        if (get().draining) return 0;
        set({ draining: true });
        let confirmed = 0;
        try {
          for (const item of [...get().items]) {
            const id = item.issue.id;
            try {
              await send.create(item.mid, item.issue);
              confirmed++;
              set((s) => ({ items: s.items.filter((x) => x.issue.id !== id) }));
            } catch (e) {
              const err = e as Err;
              if (retryLater(err)) break; // keep this and everything after it, in order
              set((s) => ({
                items: s.items.filter((x) => x.issue.id !== id),
                problems: [...s.problems, { item, code: err.code ?? 'error', message: err.message ?? '', at: new Date().toISOString() }],
              }));
            }
          }
        } finally {
          set({ draining: false });
        }
        return confirmed;
      },
      dismiss: (id) => set((s) => ({ problems: s.problems.filter((p) => p.item.issue.id !== id) })),
      retry: (id) => set((s) => {
        const p = s.problems.find((x) => x.item.issue.id === id);
        return p ? { problems: s.problems.filter((x) => x !== p), items: [...s.items, p.item] } : s;
      }),
    }),
    {
      name: ISSUE_OUTBOX_KEY,
      storage: createJSONStorage(() => durable),
      partialize: (s) => ({ items: s.items, problems: s.problems }),
    },
  ),
);
