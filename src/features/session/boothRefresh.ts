/**
 * spec admin-booths AB2, AB5, AB6, AB8: the volunteer's phone notices booth changes made by an admin or the provider.
 * Checked when the app opens, when it comes back to the front (at most once a minute) and when the "Your booths changed"
 * push arrives. Then: new booths are downloaded for offline use, the booth on screen moves if it was removed, and the voter
 * lists of booths that are no longer theirs are deleted from the phone once nothing for them is waiting to be sent.
 */
import { authApi } from '@/api/adminApi';
import { api } from '@/api/client';
import type { Booth } from '@/api/types';
import { keys, queryClient, setOnBoothGone } from '@/features/data';
import { i18n } from '@/i18n';
import { useNotice } from '@/stores/notice';
import { useOutbox } from '@/stores/outbox';
import { usePrefs } from '@/stores/prefs';
import { useSession } from '@/stores/session';

export interface RefreshPlan { added: number[]; removed: number[]; select: number | null; purge: number[]; prefetch: number[] }

/** Pure: what to do on the phone, given the booths before / after, the booth on screen, cached lists and waiting changes. */
export function boothRefreshPlan(p: { before: number[]; after: number[]; selected: number; cached: number[]; waiting: number[] }): RefreshPlan {
  const sort = (x: number[]) => [...new Set(x)].sort((a, b) => a - b);
  const added = sort(p.after.filter((n) => !p.before.includes(n)));
  const removed = sort(p.before.filter((n) => !p.after.includes(n)));
  const select = p.after.length && !p.after.includes(p.selected) ? Math.min(...p.after) : null;
  const purge = sort(p.cached.filter((b) => b > 0 && !p.after.includes(b) && !p.waiting.includes(b)));
  return { added, removed, select, purge, prefetch: added };
}

const MIN_GAP_MS = 60_000;
let lastCheck = 0;

/** Checks the server for this volunteer's booths and applies the plan. Offline: does nothing (next time). */
export async function refreshBooths(opts: { force?: boolean } = {}): Promise<RefreshPlan | null> {
  const s = useSession.getState();
  const mid = s.membershipId;
  if (s.mode !== 'volunteer' || !mid) return null;
  if (!opts.force && Date.now() - lastCheck < MIN_GAP_MS) return null;
  lastCheck = Date.now();
  const before = s.me?.memberships.find((m) => m.id === mid)?.booths ?? [];
  let me;
  try {
    me = await authApi.me();
  } catch {
    return null; // no internet: keep everything as it is
  }
  const mem = me.memberships.find((m) => m.id === mid);
  if (!mem) return null; // removed from the team: handled by the normal sign-in flow
  useSession.getState().setMe(me);
  const after = mem.booths;
  const cached = queryClient.getQueryCache().findAll({ queryKey: ['voters'] }).map((q) => Number(q.queryKey[1])).filter((n) => Number.isFinite(n));
  const waiting = useOutbox.getState().items.filter((w) => (w.mid ?? null) === mid && w.booth != null).map((w) => w.booth as number);
  const plan = boothRefreshPlan({ before, after, selected: usePrefs.getState().booth, cached, waiting });
  // AB18: the saved booth list can be behind even when /me was already current (e.g. updated by another check).
  const listed = queryClient.getQueryData<Booth[]>(keys.booths)?.map((b) => b.no).sort((a, b) => a - b);
  const listStale = !!listed && listed.join(',') !== [...after].sort((a, b) => a - b).join(',');
  if (listStale) void queryClient.invalidateQueries({ queryKey: keys.booths });
  if (plan.added.length || plan.removed.length) {
    if (!listStale) void queryClient.invalidateQueries({ queryKey: keys.booths });
    void queryClient.invalidateQueries({ queryKey: keys.tasks });
    const list = [...plan.added.map((n) => `+${n}`), ...plan.removed.map((n) => `−${n}`)].join(' ');
    useNotice.getState().show(i18n.t('ab.changed', { list }));
  }
  if (plan.select != null) usePrefs.getState().setBooth(plan.select);
  for (const b of plan.purge) queryClient.removeQueries({ queryKey: keys.voters(b), exact: true });
  for (const b of plan.prefetch) void queryClient.prefetchQuery({ queryKey: keys.voters(b), queryFn: () => api.getVoters(b) }).catch(() => undefined);
  return plan;
}

// spec admin-booths AB18: a booth the server refuses → check the booths at once (moves off it, lists only held booths).
setOnBoothGone(() => { void refreshBooths({ force: true }); });
