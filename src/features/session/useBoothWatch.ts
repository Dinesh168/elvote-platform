/**
 * spec admin-booths AB2 / AB18: while the volunteer app is open, keep its booths current — on open (forced), when the app
 * comes back to the front, when the "Your booths changed" notification arrives, and every 5 minutes while it is open.
 */
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { listenPushReceived } from '@/features/pollingDay/push';
import { refreshBooths } from '@/features/session/boothRefresh';

export const BOOTH_CHECK_MS = 5 * 60_000;

/** Starts the checks; returns the stop function. */
export function startBoothWatch(): () => void {
  void refreshBooths({ force: true });
  const timer = setInterval(() => { if (AppState.currentState !== 'background') void refreshBooths({ force: true }); }, BOOTH_CHECK_MS);
  const app = AppState.addEventListener('change', (st) => { if (st === 'active') void refreshBooths(); });
  const stopPush = listenPushReceived((type) => { if (type === 'booths_changed') void refreshBooths({ force: true }); });
  return () => { clearInterval(timer); app.remove(); stopPush(); };
}

export function useBoothWatch(membershipId: string | null | undefined) {
  useEffect(() => (membershipId ? startBoothWatch() : undefined), [membershipId]);
}
