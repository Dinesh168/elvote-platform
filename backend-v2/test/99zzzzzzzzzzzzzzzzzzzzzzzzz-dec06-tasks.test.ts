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
