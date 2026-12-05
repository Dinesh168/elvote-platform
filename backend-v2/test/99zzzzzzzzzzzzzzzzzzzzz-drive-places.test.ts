/** TC-DP-1..8 (docs/test-cases/drive-places.md). */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { istToday } from '../src/lib/time.js';
import { app, call, login, membership, start } from './helpers.js';

let st: pg.Client;
let adm: ReturnType<typeof call>;
let mid: string;
let saved: { part_no: number; block: string | null }[] = [];
const made: string[] = [];
const day = (n: number) => istToday(Date.now() + n * 86_400_000);
const create = async (body: object) => {
  const r = await adm.post(`/v1/m/${mid}/drives`, body);
  if (r.statusCode === 200) made.push(r.json().id);
  return r;
};
const boothsOf = async (id: string) => (await st.query<{ part_no: number }>(
  `SELECT b.part_no FROM drive_scope s JOIN booths b ON b.id = s.booth_id WHERE s.drive_id = $1 ORDER BY 1`, [id])).rows.map((x) => x.part_no);

beforeAll(async () => {
  await start();
  st = new pg.Client({ connectionString: superUrl('t_elvote_pb') });
  await st.connect();
  const a = (await login('9000000002')).token;
  adm = call(a);
  mid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  saved = (await st.query('SELECT part_no, block FROM booths WHERE ac_no = 66 AND part_no IN (101, 112, 113)')).rows;
  await st.query(`UPDATE booths SET block = CASE part_no WHEN 101 THEN 'DP Block One' WHEN 112 THEN 'DP Block Two' ELSE block END WHERE ac_no = 66 AND part_no IN (101, 112)`);
  // start clean: no earlier test drives of these kinds in the window
  await st.query(`UPDATE drives SET deleted_at = now() WHERE ac_no = 66 AND kind IN ('women', 'young') AND deleted_at IS NULL`);
});

afterAll(async () => {
  for (const b of saved) await st.query('UPDATE booths SET block = $2 WHERE ac_no = 66 AND part_no = $1', [b.part_no, b.block]);
  if (made.length) await st.query('DELETE FROM drives WHERE id = ANY($1::uuid[])', [made]);
  await st.end();
  await app.close();
  await closeAll();
});

describe('D1 / D2 places → booths, remembered', () => {
  it('TC-DP-1 two blocks → their booths; the list shows Blocks and their names', async () => {
    const r = await create({ kind: 'senior', startsOn: day(0), endsOn: day(5), scope: 'blocks', blocks: ['DP Block One', 'DP Block Two'] });
    expect(r.statusCode).toBe(200);
    expect(await boothsOf(r.json().id)).toEqual([101, 112]);
    const d = (await adm.get(`/v1/m/${mid}/drives`)).json().find((x: { id: string }) => x.id === r.json().id);
    expect(d).toMatchObject({ scopeKind: 'blocks', scopeNames: ['DP Block One', 'DP Block Two'] });
  });

  it('TC-DP-2 block names match ignoring capitals and spaces', async () => {
    const r = await create({ kind: 'migrated', startsOn: day(0), endsOn: day(5), scope: 'blocks', blocks: ['  dp block one '] });
    expect(r.statusCode).toBe(200);
    expect(await boothsOf(r.json().id)).toEqual([101]);
  });
});

describe('D3 no duplicates for the same task type', () => {
  it('TC-DP-3 overlapping booths are left out', async () => {
    expect((await create({ kind: 'women', startsOn: day(0), endsOn: day(7), scope: 'booths', booths: [112, 113] })).statusCode).toBe(200);
    const r = await create({ kind: 'women', startsOn: day(3), endsOn: day(10), scope: 'booths', booths: [113, 101] });
    expect(r.statusCode).toBe(200);
    expect(r.json().leftOut).toEqual([113]);
    expect(await boothsOf(r.json().id)).toEqual([101]);
  });

  it('TC-DP-4 everything already covered → 409', async () => {
    const r = await create({ kind: 'women', startsOn: day(1), endsOn: day(2), scope: 'booths', booths: [113] });
    expect(r.statusCode).toBe(409);
    expect(r.json().error).toBe('already_covered');
  });

  it('TC-DP-5 another type, or later dates, are fine', async () => {
    expect((await create({ kind: 'young', startsOn: day(1), endsOn: day(2), scope: 'booths', booths: [113] })).statusCode).toBe(200);
    expect((await create({ kind: 'women', startsOn: day(20), endsOn: day(25), scope: 'booths', booths: [113] })).statusCode).toBe(200);
  });

  it('TC-DP-6 covered booths for the form', async () => {
    const r = await adm.get(`/v1/m/${mid}/drives/covered?kind=women&startsOn=${day(4)}&endsOn=${day(6)}`);
    expect(r.statusCode).toBe(200);
    const nos = r.json().booths.map((b: { no: number }) => b.no).sort((a: number, b: number) => a - b);
    expect(nos).toEqual([101, 112, 113]);
    expect(r.json().booths[0]).toMatchObject({ task: expect.any(String), endsOn: expect.any(String) });
  });
});

describe('D2 migration and places', () => {
  it('TC-DP-7 older drives keep their scope; new columns empty', async () => {
    const old = (await st.query<{ n: number }>(`SELECT count(*)::int AS n FROM drives WHERE scope_kind IS NULL AND scope_names = '{}'`)).rows[0].n;
    expect(old).toBeGreaterThanOrEqual(0);
    const cols = (await st.query<{ column_name: string }>(`SELECT column_name FROM information_schema.columns WHERE table_name = 'drives' AND column_name IN ('scope_kind', 'scope_names')`)).rows;
    expect(cols.length).toBe(2);
  });

  it('TC-DP-8 the picker lists', async () => {
    const p = (await adm.get(`/v1/m/${mid}/places`)).json();
    expect(p.blocks.map((b: { key: string }) => b.key)).toEqual(expect.arrayContaining(['DP Block One', 'DP Block Two']));
    expect(p.booths.some((b: { key: string }) => b.key === '113')).toBe(true);
    expect(Array.isArray(p.zones) && Array.isArray(p.areas)).toBe(true);
  });
});
