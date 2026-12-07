/** Pure helpers for the super-admin booth picker (spec super-admin-booths SB2, SB5). Unit-tested. */
import type { TeamPerson } from '@/api/adminApi';

/** What a save would change: booths to add, to remove and to keep (each sorted). */
export function boothChanges(before: number[], after: number[]): { add: number[]; remove: number[]; keep: number[] } {
  const b = new Set(before);
  const a = new Set(after);
  const sort = (x: number[]) => [...new Set(x)].sort((p, q) => p - q);
  return { add: sort(after.filter((n) => !b.has(n))), remove: sort(before.filter((n) => !a.has(n))), keep: sort(after.filter((n) => b.has(n))) };
}

/** Booth → names of the other approved volunteers of the team who have it (never the person being edited). */
export function othersByBooth(people: Pick<TeamPerson, 'membershipId' | 'name' | 'role' | 'status' | 'booths'>[], exceptMembershipId?: string): Map<number, string[]> {
  const out = new Map<number, string[]>();
  for (const p of people) {
    if (p.role !== 'volunteer' || p.status !== 'approved' || p.membershipId === exceptMembershipId) continue;
    for (const no of p.booths) out.set(no, [...(out.get(no) ?? []), p.name]);
  }
  return out;
}
