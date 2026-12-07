/**
 * Server-state hooks (TanStack Query) + offline-first writes through the outbox (spec O2, O3).
 * Screens use only these hooks, never the API implementation.
 */
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { ApiError } from '@/api/http';
import { applyPatch } from '@/api/mock/mockApi';
import type { Booth, Voter, VoterPatch } from '@/api/types';
import { requestSync, setOnSynced, useSyncState } from '@/features/sync/engine';
import { durable } from '@/lib/durable';
import { useOutbox } from '@/stores/outbox';
import { localizeBooth, localizeVoter, showRegional } from '@/features/session/localize';
import { activeMembership, useActiveMembership } from '@/stores/session';

/** Data kept on the device for 30 days so the app works without internet after a restart (spec sync-modes S1). */
export const CACHE_MAX_AGE = 30 * 24 * 60 * 60_000;
export const queryClient = new QueryClient({
  // gcTime must be Infinity, not 30 days: timers longer than ~24.8 days (2^31 ms) overflow and fire at once,
  // which threw the restored offline data away immediately. The device copy itself expires after CACHE_MAX_AGE.
  defaultOptions: { queries: { staleTime: 60_000, gcTime: Infinity, retry: 2, networkMode: 'offlineFirst' } },
});

/** On-device copy of the volunteer's booths, voters, tasks and branding (SQLite on phones, IndexedDB on the web). */
export const CACHE_KEY = 'elvote.cache.v1';
export const persister = createAsyncStoragePersister({ storage: durable, key: CACHE_KEY, throttleTime: 1000 });
const KEEP = new Set(['voters', 'booths', 'tasks', 'branding', 'me']);
export const persistOptions = {
  persister,
  maxAge: CACHE_MAX_AGE,
  buster: 'v1',
  // Keep anything that holds data — also when the last refresh failed (offline): the data is still good.
  dehydrateOptions: { shouldDehydrateQuery: (q: { queryKey: readonly unknown[]; state: { dataUpdatedAt: number } }) => q.state.dataUpdatedAt > 0 && KEEP.has(String(q.queryKey[0])) },
};

/** Logout: forget this person's data on the device (only called when nothing is waiting to be sent). */
export async function clearDeviceCache() {
  queryClient.clear();
  await durable.removeItem(CACHE_KEY).catch(() => undefined);
}

export const keys = {
  me: ['me'] as const,
  booths: ['booths'] as const,
  tasks: ['tasks'] as const,
  branding: ['branding'] as const,
  voters: (booth: number) => ['voters', booth] as const,
};

export const useMe = () => useQuery({ queryKey: keys.me, queryFn: api.getMe });
/** spec bilingual-roll L3: show regional names when the app language is this assembly's data language. */
export function useRegionalData() {
  const { i18n } = useTranslation();
  return showRegional(i18n.language, useActiveMembership()?.dataLang);
}

export const useBooths = () => {
  const regional = useRegionalData();
  const select = useCallback((list: Booth[]) => list.map((b) => localizeBooth(b, regional)), [regional]);
  return useQuery({ queryKey: keys.booths, queryFn: api.getBooths, select });
};
/** How a booth is named: its polling station name (address only when there is no name). Owner 2026-12-01 reverted the
 * 2026-11-27 "address everywhere" change (spec booth-address-first-voter B1). */
export const boothDisplayText = (b: Pick<Booth, 'name' | 'address'>) => b.name || b.address || '';
/**
 * Booth text in the person's language, inside a team. `boothText(no, fallback)` / `boothLabel(no, fallback)` = "12 · name".
 */
export function useBoothText() {
  const regional = useRegionalData();
  const inTeam = !!useActiveMembership()?.id;
  const q = useQuery({ queryKey: keys.booths, queryFn: api.getBooths, enabled: inTeam, select: useCallback((list: Booth[]) => list.map((b) => localizeBooth(b, regional)), [regional]) });
  const byNo = useMemo(() => new Map((q.data ?? []).map((b) => [b.no, boothDisplayText(b)])), [q.data]);
  const boothText = useCallback((no: number, fallback = '') => byNo.get(no) || fallback, [byNo]);
  const boothLabel = useCallback((no: number, fallback = '') => { const x = boothText(no, fallback); return x ? `${no} · ${x}` : String(no); }, [boothText]);
  return { boothText, boothLabel };
}
export const useTasks = () => useQuery({ queryKey: keys.tasks, queryFn: api.getTasks });
export const useBranding = () => useQuery({ queryKey: keys.branding, queryFn: api.getBranding, staleTime: 10 * 60_000 });
/** Changes still waiting to be sent stay visible after a refresh from the server (spec sync-modes S2). */
function withPending(booth: number, list: Voter[]): Voter[] {
  const pending = useOutbox.getState().items.filter((w) => w.booth === booth);
  if (!pending.length) return list;
  const byId = new Map(list.map((v) => [v.id, v]));
  for (const w of pending) {
    const v = byId.get(w.voterId);
    if (v) applyPatch(v, w.patch);
  }
  return list;
}

/** spec admin-booths AB18: the server says this booth is no longer the volunteer's (403 booth_forbidden). */
const isBoothGone = (e: unknown) => e instanceof ApiError && e.code === 'booth_forbidden';
let onBoothGone: (() => void) | null = null;
/** The booth check registers here (no import cycle): it reloads the booths and moves off the removed one. */
export const setOnBoothGone = (f: (() => void) | null) => { onBoothGone = f; };
export function noteBoothGone(e: unknown) { if (isBoothGone(e)) onBoothGone?.(); }
/** AB18: a removed booth is not retried (it will not come back); other failures retry twice as before. */
export const votersRetry = (count: number, e: unknown) => !isBoothGone(e) && count < 2;

export const useVoters = (booth: number) => {
  const regional = useRegionalData();
  const select = useCallback((list: Voter[]) => list.map((v) => localizeVoter(v, regional)), [regional]);
  // booth 0 = no booth picked (admin pages of a zone or the whole assembly): nothing to load.
  return useQuery({
    queryKey: keys.voters(booth),
    queryFn: async () => {
      try {
        return withPending(booth, await api.getVoters(booth));
      } catch (e) {
        noteBoothGone(e);
        throw e;
      }
    },
    select, enabled: booth > 0, retry: votersRetry,
  });
};

function patchCache(booth: number, id: string, patch: VoterPatch) {
  queryClient.setQueryData<Voter[]>(keys.voters(booth), (old) =>
    old?.map((v) => (v.id === id ? applyPatch({ ...v }, patch) : v)),
  );
}

/** Sends what is waiting now, whatever the mode (Sync now button). */
export function syncNow() {
  return requestSync('manual');
}

// After the server confirms changes, refresh lists in the background (others' work, admin tasks).
setOnSynced(() => {
  void queryClient.invalidateQueries({ queryKey: ['voters'] });
  void queryClient.invalidateQueries({ queryKey: keys.tasks });
});

export interface SaveHandle {
  undo: () => void;
}

/**
 * Saves a change to a voter: updates the screen at once (optimistic), queues it, then syncs.
 * Returns an Undo handle that removes the queued write, or queues the reverse change if already sent.
 */
export function saveVoter(before: Voter, patch: VoterPatch): SaveHandle {
  // spec task-visits V1: `task` marks the change as a visit for one task; it is sent, not stored on the voter, never undone
  const { task: _task, ...fields } = patch;
  if (Object.keys(fields).length) patchCache(before.booth, before.id, fields);
  const mid = activeMembership()?.id ?? null;
  const writeId = useOutbox.getState().enqueue({ voterId: before.id, booth: before.booth, mid, patch });
  void requestSync('change');
  return {
    undo: () => {
      const reverse: VoterPatch = {};
      for (const k of Object.keys(fields) as (keyof VoterPatch)[]) {
        (reverse as Record<string, unknown>)[k] = before[k as keyof Voter] ?? null;
      }
      if (Object.keys(reverse).length) patchCache(before.booth, before.id, reverse);
      const queued = useOutbox.getState().items.some((i) => i.id === writeId);
      if (queued) {
        useOutbox.getState().remove(writeId);
        // spec task-visits V1: Undo takes back the field change, not the visit
        if (patch.task) useOutbox.getState().enqueue({ voterId: before.id, booth: before.booth, mid, patch: { task: patch.task } });
      } else if (Object.keys(reverse).length) {
        useOutbox.getState().enqueue({ voterId: before.id, booth: before.booth, mid, patch: reverse });
      }
      void requestSync('change');
    },
  };
}

/** Online status (the sync engine listens to the network and sends when the mode allows). */
export function useOnline() {
  return useSyncState((st) => st.online);
}

export const useQC = useQueryClient;

