/** TC-AB-15 (docs/test-cases/admin-booths.md): what the phone does when the volunteer's booths change. */
import { boothRefreshPlan } from './boothRefresh';

describe('admin-booths AB2 / AB5 / AB6 / AB8: booth refresh plan', () => {
  it('TC-AB-15a added, removed, selected moves, removed booth deleted, new booth downloaded', () => {
    const p = boothRefreshPlan({ before: [1, 2], after: [2, 3], selected: 1, cached: [1, 2], waiting: [] });
    expect(p.added).toEqual([3]);
    expect(p.removed).toEqual([1]);
    expect(p.select).toBe(2);
    expect(p.purge).toEqual([1]);
    expect(p.prefetch).toEqual([3]);
  });

  it('TC-AB-15b a removed booth with changes still waiting keeps its voters on the phone', () => {
    const p = boothRefreshPlan({ before: [1, 2], after: [2], selected: 2, cached: [1, 2], waiting: [1] });
    expect(p.purge).toEqual([]);
    expect(p.select).toBeNull(); // the booth on screen is still theirs
  });

  it('TC-AB-15c a booth left over from earlier (not held, nothing waiting) is deleted on any check', () => {
    const p = boothRefreshPlan({ before: [2], after: [2], selected: 2, cached: [2, 9], waiting: [] });
    expect(p.added).toEqual([]);
    expect(p.removed).toEqual([]);
    expect(p.purge).toEqual([9]);
  });

  it('TC-AB-15d no booths left: nothing selected, nothing deleted that still waits', () => {
    const p = boothRefreshPlan({ before: [4], after: [], selected: 4, cached: [4], waiting: [4] });
    expect(p.select).toBeNull();
    expect(p.purge).toEqual([]);
  });
});
