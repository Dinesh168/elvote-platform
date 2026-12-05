/** spec message-volunteers M3: route params → where the page was opened from and which place. */
import type { From, Place } from './logic';

type P = { from?: string | string[]; view?: string | string[]; key?: string | string[]; booth?: string | string[] };
const one = (x: string | string[] | undefined) => (Array.isArray(x) ? x[0] : x);

export function pageArgs(p: P, dflt: From): { from: From; place: Place | null } {
  const f = one(p.from);
  const from: From = f === 'team' || f === 'quiet' || f === 'place' ? f : dflt;
  const v = one(p.view);
  const view: Place['view'] = v === 'block' || v === 'area' ? v : 'zone';
  const n = Number(one(p.booth));
  const booth = Number.isInteger(n) && n > 0 ? n : undefined;
  const key = one(p.key) || undefined;
  return { from, place: booth || key ? { view, key, booth } : null };
}
