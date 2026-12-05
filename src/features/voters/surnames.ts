import type { Voter } from '@/api/types';

export interface SurnameRow {
  /** null = "No surname" (one word or junk, spec surnames-places O1). */
  surname: string | null;
  count: number;
  our: number;
  target: number;
  opp: number;
  notMet: number;
}

/** A real word: 2+ characters, no digits, punctuation or symbols (any script). */
const REAL = /^[^\p{N}\p{P}\p{S}]{2,}$/u;

/**
 * spec surnames-places O1 (same rule as the server): the last real word when the name has 2+ real words,
 * with a capital first letter ("SANDHU" → "Sandhu"); otherwise null = No surname.
 */
export function surnameOf(name: string): string | null {
  const words = name.trim().split(/\s+/).filter((w) => REAL.test(w));
  if (words.length < 2) return null;
  const w = words[words.length - 1].toLowerCase();
  return w.charAt(0).toUpperCase() + w.slice(1);
}

/** Families by surname in one booth (V-LIST-4). Biggest families first, then A–Z; No surname last. */
export function surnames(voters: Voter[], booth: number): SurnameRow[] {
  const map = new Map<string | null, SurnameRow>();
  for (const v of voters) {
    if (v.booth !== booth) continue;
    const surname = surnameOf(v.name);
    const r = map.get(surname) ?? { surname, count: 0, our: 0, target: 0, opp: 0, notMet: 0 };
    r.count += 1;
    if (v.group) r[v.group] += 1;
    else r.notMet += 1;
    map.set(surname, r);
  }
  return [...map.values()].sort((a, b) =>
    a.surname === null ? 1 : b.surname === null ? -1 : b.count - a.count || a.surname.localeCompare(b.surname));
}
