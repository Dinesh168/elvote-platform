/** Pure helpers for the booth picker (spec super-admin-booths SB2, SB5; admin-booths AB9, AB12). Unit-tested. */
import type { TeamPerson } from '@/api/adminApi';

/** What a save would change: booths to add, to remove and to keep (each sorted). */
export function boothChanges(before: number[], after: number[]): { add: number[]; remove: number[]; keep: number[] } {
  const b = new Set(before);
  const a = new Set(after);
  const sort = (x: number[]) => [...new Set(x)].sort((p, q) => p - q);
  return { add: sort(after.filter((n) => !b.has(n))), remove: sort(before.filter((n) => !a.has(n))), keep: sort(after.filter((n) => b.has(n))) };
}

/** Booth → names of the other approved volunteers of the team who have it (never the person being edited). */
export function othersByBooth(people: (Pick<TeamPerson, 'membershipId' | 'name' | 'booths'> & { role: string; status: string })[], exceptMembershipId?: string): Map<number, string[]> {
  const out = new Map<number, string[]>();
  for (const p of people) {
    if (p.role !== 'volunteer' || p.status !== 'approved' || p.membershipId === exceptMembershipId) continue;
    for (const no of p.booths) out.set(no, [...(out.get(no) ?? []), p.name]);
  }
  return out;
}

/** spec admin-booths AB12: open tasks this person would lose — the task has booths, they had one of them, and none after. */
export function tasksLost<T extends { parts: number[] | null }>(tasks: T[], before: number[], after: number[]): T[] {
  return tasks.filter((t) => t.parts !== null && t.parts.some((p) => before.includes(p)) && !t.parts.some((p) => after.includes(p)));
}

/** spec admin-booths AB9: added booths that would then have `min` or more volunteers (this person included). */
export function crowded(added: number[], others: Map<number, string[]> | undefined, min = 3): { no: number; n: number }[] {
  return added.map((no) => ({ no, n: (others?.get(no)?.length ?? 0) + 1 })).filter((x) => x.n >= min);
}
