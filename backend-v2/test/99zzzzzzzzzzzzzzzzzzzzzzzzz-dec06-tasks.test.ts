/** TC-I6-1 (docs/test-cases/dec06-fixes.md): every task kind targets exactly the voters of its dashboard tile. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll } from '../src/db/pools.js';
import { processDirty } from '../src/lib/stats.js';
import { app, call, login, membership, start } from './helpers.js';

let adm: ReturnType<typeof call>;
let mid: string;
const made: string[] = [];

beforeAll(async () => {
  await start();
  const a = (await login('9000000002')).token;
  adm = call(a);
  mid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  await processDirty();
  // leftovers of an earlier run (tasks in 2031 are made only by this test)
  for (const d of (await adm.get(`/v1/m/${mid}/drives`)).json()) if (String(d.startsOn).startsWith('2031')) await adm.del(`/v1/m/${mid}/drives/${d.id}`);
});

afterAll(async () => {
  for (const id of made) await adm.del(`/v1/m/${mid}/drives/${id}`);
  await app.close();
  await closeAll();
});

describe('I6 task counts = dashboard counts', () => {
  it('TC-I6-1 each kind over the whole assembly equals its dashboard total', async () => {
    const booths: Record<string, number>[] = (await adm.get(`/v1/m/${mid}/booth-stats`)).json().booths;
    const sum = (k: string) => booths.reduce((a, b) => a + (b[k] ?? 0), 0);
    const pairs: [string, string][] = [['first_time', 'firstTime'], ['women', 'female'], ['young', 'young'], ['senior', 'senior'], ['target', 'target'], ['our', 'our'], ['migrated', 'moved']];
    for (const [i, [kind, tile]] of pairs.entries()) {
      const day = `2031-0${(i % 9) + 1}-1${i % 9}`;
      const r = await adm.post(`/v1/m/${mid}/drives`, { kind, startsOn: day, endsOn: day, scope: 'all' });
      expect(r.statusCode, `${kind}: ${r.body}`).toBeLessThan(300);
      made.push(r.json().id);
      const d = (await adm.get(`/v1/m/${mid}/drives`)).json().find((x: { id: string }) => x.id === r.json().id) ?? r.json();
      expect({ kind, targeted: d.targeted }).toEqual({ kind, targeted: sum(tile) });
    }
  });
});

/** TC-I11-1: booth-stats lists each booth's volunteers, so a place counts a person once. */
describe('I11 volunteers counted once', () => {
  it('TC-I11-1 volIds per booth; distinct people <= booth links', async () => {
    const booths: { volunteers: number; volIds: string[] }[] = (await adm.get(`/v1/m/${mid}/booth-stats`)).json().booths;
    for (const b of booths) expect(b.volIds.length).toBe(b.volunteers);
    const links = booths.reduce((a, b) => a + b.volunteers, 0);
    const people = new Set(booths.flatMap((b) => b.volIds)).size;
    expect(people).toBeGreaterThan(0);
    expect(people).toBeLessThanOrEqual(links);
  });
});

/** TC-I1-1: task progress per booth (with zone, block, area) adds up to the task total; a zone task lists only its booths. */
describe('I1 task progress down to booths', () => {
  it('TC-I1-1 byBooth with zone / block / area; sums match; zone task only has that zone', async () => {
    const all = await adm.post(`/v1/m/${mid}/drives`, { kind: 'other', customName: 'I1 all', startsOn: '2031-11-01', endsOn: '2031-11-02', scope: 'all' });
    expect(all.statusCode).toBeLessThan(300);
    made.push(all.json().id);
    const list = (await adm.get(`/v1/m/${mid}/drives`)).json();
    const d = list.find((x: { id: string }) => x.id === all.json().id);
    expect(Array.isArray(d.byBooth)).toBe(true);
    expect(d.byBooth.length).toBeGreaterThan(1);
    expect(d.byBooth[0]).toEqual(expect.objectContaining({ no: expect.any(Number), name: expect.any(String), zone: expect.any(String), targeted: expect.any(Number), completed: expect.any(Number) }));
    expect('block' in d.byBooth[0] && 'area' in d.byBooth[0]).toBe(true);
    expect(d.byBooth.reduce((a: number, b: { targeted: number }) => a + b.targeted, 0)).toBe(d.targeted);
    expect(d.byZone.reduce((a: number, z: { targeted: number }) => a + z.targeted, 0)).toBe(d.targeted);
    const zoned = d.byBooth.find((b: { zoneId: string | null }) => b.zoneId);
    if (zoned) {
      const z = await adm.post(`/v1/m/${mid}/drives`, { kind: 'other', customName: 'I1 zone', startsOn: '2031-11-03', endsOn: '2031-11-04', scope: 'zones', zoneIds: [zoned.zoneId] });
      expect(z.statusCode).toBeLessThan(300);
      made.push(z.json().id);
      const dz = (await adm.get(`/v1/m/${mid}/drives`)).json().find((x: { id: string }) => x.id === z.json().id);
      expect(new Set(dz.byBooth.map((b: { zone: string }) => b.zone))).toEqual(new Set([zoned.zone]));
    }
  });
});

/** TC-I10-1: the numbers behind the percentages reach the app (overview contacted / voters; trend rows' votes). */
describe('I10 exact numbers with percentages', () => {
  it('TC-I10-1 overview rows carry contacted and voters; trend rows carry our votes', async () => {
    const o = (await adm.get('/v1/me/overview')).json();
    const row = o.rows.find((x: { membershipId: string }) => x.membershipId === mid);
    expect(row).toEqual(expect.objectContaining({ contacted: expect.any(Number), voters: expect.any(Number), contactedPct: expect.any(Number) }));
    expect(row.voters ? Math.round((row.contacted / row.voters) * 100) : 0).toBe(row.contactedPct);
    const tr = (await adm.get(`/v1/m/${mid}/trend?level=assembly`)).json();
    for (const c of tr.children ?? []) if (c.ours !== null) {
      expect(typeof c.oursVotes).toBe('number');
      expect(c.totalVotes).toBeGreaterThanOrEqual(c.oursVotes); // spec dec06-fixes R5: (party votes / all votes)
    }
  });
});

/** TC-TY-1: Trend for one year, or the comparison (default); the list of years comes back either way. */
describe('Trend year choice', () => {
  it('TC-TY-1 ?year=Y shows only that year (no change); no year = comparison; allYears always listed', async () => {
    const cmp = (await adm.get(`/v1/m/${mid}/trend?level=assembly`)).json();
    expect(Array.isArray(cmp.allYears)).toBe(true);
    expect(cmp.allYears).toEqual([...cmp.allYears].sort((a: number, b: number) => a - b));
    if (!cmp.party || cmp.allYears.length < 1) return;
    const y = cmp.allYears[0];
    const one = (await adm.get(`/v1/m/${mid}/trend?level=assembly&year=${y}`)).json();
    expect(one.years.map((x: { year: number }) => x.year)).toEqual([y]);
    expect(one.swing).toBeNull();
    for (const c of one.children ?? []) expect(c.swing).toBeNull();
    expect(one.allYears).toEqual(cmp.allYears);
    expect((await adm.get(`/v1/m/${mid}/trend?level=assembly&year=1999`)).json().years.length).toBe(cmp.years.length); // unknown year → comparison
  });
});
