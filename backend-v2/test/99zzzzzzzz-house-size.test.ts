/** TC-HS-1..11 (docs/test-cases/house-size.md): the house rule (same vectors as the app) and the booth counters. */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { bandCounts, houseKeys, isMissingHouse } from '../src/lib/houseKeys.js';
import { processDirty } from '../src/lib/stats.js';
import { app, call, login, membership, start } from './helpers.js';

let st: pg.Client;
let adm: ReturnType<typeof call>;
let mid: string;
let partyId: string;
let boothId: string;
let partNo: number;
let saved: { id: string; house_no: string | null; section_no: number | null; name: string; relative_name: string | null }[] = [];

beforeAll(async () => {
  await start();
  st = new pg.Client({ connectionString: superUrl('t_elvote_pb') });
  await st.connect();
  const tok = (await login('9000000002')).token;
  adm = call(tok);
  mid = await membership(tok, (m) => m.role === 'admin' && m.acNo === 66);
  partyId = (await adm.get('/v1/me')).json().memberships.find((m: { id: string }) => m.id === mid).partyId;
  const b = await st.query<{ id: string; part_no: number }>(
    `SELECT b.id, b.part_no FROM booths b WHERE b.ac_no = 66 AND (SELECT count(*) FROM voters v WHERE v.booth_id = b.id AND v.status IN ('active','added')) >= 20 ORDER BY b.part_no LIMIT 1`);
  boothId = b.rows[0].id;
  partNo = b.rows[0].part_no;
  saved = (await st.query(`SELECT id, house_no, section_no, name, relative_name FROM voters WHERE booth_id = $1 AND ac_no = 66`, [boothId])).rows;
});
afterAll(async () => {
  for (const v of saved) {
    await st.query('UPDATE voters SET house_no = $2, section_no = $3, name = $4, relative_name = $5 WHERE ac_no = 66 AND id = $1', [v.id, v.house_no, v.section_no, v.name, v.relative_name]);
  }
  await st.query('INSERT INTO stats_dirty (party_id, booth_id) SELECT party_id, booth_id FROM stats_booth WHERE booth_id = $1 ON CONFLICT DO NOTHING', [boothId]);
  while (await processDirty(500));
  await st.end();
  await app.close();
  await closeAll();
});

describe('O1 / O1b rule (server copy)', () => {
  it('TC-HS-1/2 missing vs real', () => {
    for (const h of ['', '.', '..', '-', ',', 'ਨਾ', 'ਸ਼ਾਮਪੁਰਾ', '0', '00', '0/0', '੦', '०', null]) expect(isMissingHouse(h)).toBe(true);
    for (const h of ['12', '12/3', 'A-45', 'ਮਕਾਨ ਨੰ 99', '१२', '੧੨', '0-5']) expect(isMissingHouse(h)).toBe(false);
  });
  it('TC-HS-3 three families → NA-01 (5), NA-02 (4), NA-03 (3)', () => {
    const f = (sno: number, house: string, name: string, relative: string) => ({ id: String(sno), sno, house, section: 1, name, relative });
    const k = houseKeys([
      f(1, '0', 'Ram Lal', 'Hari Lal'), f(2, '0', 'Sita', 'Ram Lal'), f(3, '0', 'Ajay', 'Ram  lal'), f(4, '0', 'Vijay', 'Ram Lal'), f(5, '0', 'Rita', 'Ram Lal'),
      f(6, '00', 'Shyam', 'Kishan'), f(7, '0', 'Gita', 'Shyam'), f(8, '.', 'Amit', 'Shyam'), f(9, '-', 'Sumit', 'Shyam'),
      f(10, '0', 'Mohan', 'Bhola'), f(11, '', 'Raju', 'Mohan'), f(12, '0', 'Pinky', 'Mohan'),
    ]);
    const n = new Map<string, number>();
    for (const v of k.values()) n.set(v, (n.get(v) ?? 0) + 1);
    expect([...n.entries()]).toEqual([['NA-01', 5], ['NA-02', 4], ['NA-03', 3]]);
    expect(bandCounts([11, 5, 9, 3, 4, 2, 1])).toEqual({ xl: 1, l: 2, m: 2, s: 2 });
  });
});

describe('B1 booth counters', () => {
  it('TC-HS-9/10 recompute counts NA families and real houses; API returns the bands', async () => {
    const ids = (await st.query<{ id: string }>(`SELECT id FROM voters WHERE booth_id = $1 AND ac_no = 66 AND status IN ('active','added') ORDER BY id`, [boothId])).rows.map((r) => r.id);
    // 6-member family + 4-member family with house "0"; 3 voters in house "7"; everyone else a house of their own.
    const famA = ids.slice(0, 6), famB = ids.slice(6, 10), h7 = ids.slice(10, 13), rest = ids.slice(13);
    await st.query(`UPDATE voters SET house_no = '0', section_no = 1, name = 'Fam A Head', relative_name = 'Old A' WHERE ac_no = 66 AND id = $1`, [famA[0]]);
    await st.query(`UPDATE voters SET house_no = '0', section_no = 1, relative_name = 'Fam A Head' WHERE ac_no = 66 AND id = ANY($1::bigint[])`, [famA.slice(1)]);
    await st.query(`UPDATE voters SET house_no = '..', section_no = 1, relative_name = 'Fam B Father' WHERE ac_no = 66 AND id = ANY($1::bigint[])`, [famB]);
    await st.query(`UPDATE voters SET house_no = '7' WHERE ac_no = 66 AND id = ANY($1::bigint[])`, [h7]);
    for (const [i, id] of rest.entries()) await st.query(`UPDATE voters SET house_no = $2 WHERE ac_no = 66 AND id = $1`, [id, `R${i + 100}`]);
    // Names of family B / the rest must not match family A's names.
    await st.query(`UPDATE voters SET name = 'B ' || id WHERE ac_no = 66 AND id = ANY($1::bigint[])`, [famB]);
    await st.query(`UPDATE voters SET name = 'A ' || id WHERE ac_no = 66 AND id = ANY($1::bigint[])`, [famA.slice(1)]);
    await st.query('INSERT INTO stats_dirty (party_id, booth_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [partyId, boothId]);
    while (await processDirty(500));

    const active = (await st.query<{ n: number }>(`SELECT count(*)::int AS n FROM voters WHERE booth_id = $1 AND ac_no = 66 AND status IN ('active','added')`, [boothId])).rows[0].n;
    const restActive = active - 13;
    const s = (await st.query(`SELECT houses, houses_xl, houses_l, houses_m, houses_s FROM stats_booth WHERE party_id = $1 AND booth_id = $2`, [partyId, boothId])).rows[0];
    expect(s).toEqual({ houses: 3 + restActive, houses_xl: 0, houses_l: 1, houses_m: 2, houses_s: restActive });

    const bs = (await adm.get(`/v1/m/${mid}/booth-stats?booth=${partNo}`)).json().booths[0];
    expect([bs.housesXl, bs.housesL, bs.housesM, bs.housesS]).toEqual([0, 1, 2, restActive]);
    const d = (await adm.get(`/v1/m/${mid}/dashboard`)).json();
    for (const k of ['housesXl', 'housesL', 'housesM', 'housesS']) expect(typeof d.totals[k]).toBe('number');
    expect(d.totals.housesXl + d.totals.housesL + d.totals.housesM + d.totals.housesS).toBe(d.totals.houses);
  });

  it('TC-HS-11 migration 016 columns exist with default 0', async () => {
    const c = await st.query(`SELECT column_name, column_default FROM information_schema.columns WHERE table_name = 'stats_booth' AND column_name LIKE 'houses\\_%' AND column_name IN ('houses_xl','houses_l','houses_m','houses_s')`);
    expect(c.rows.map((r) => r.column_default).every((x) => x === '0')).toBe(true);
    expect(c.rowCount).toBe(4);
  });
});
