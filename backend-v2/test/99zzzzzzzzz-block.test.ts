/** TC-BK-1/2, TC-MT-1..3 (docs/test-cases/block-ac50-meta.md). */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { planBoothMeta, type DbBooth, type SheetRow } from '../src/lib/boothMeta.js';
import { app, call, login, membership, start } from './helpers.js';

let st: pg.Client;
let adm: ReturnType<typeof call>;
let mid: string;
let nos: number[] = [];
let areas: { part_no: number; area: string | null }[] = [];

beforeAll(async () => {
  await start();
  st = new pg.Client({ connectionString: superUrl('t_elvote_pb') });
  await st.connect();
  const tok = (await login('9000000002')).token;
  adm = call(tok);
  mid = await membership(tok, (m) => m.role === 'admin' && m.acNo === 66);
  nos = (await st.query<{ part_no: number }>('SELECT part_no FROM booths WHERE ac_no = 66 ORDER BY part_no LIMIT 2')).rows.map((r) => r.part_no);
  areas = (await st.query('SELECT part_no, area FROM booths WHERE ac_no = 66 AND part_no = ANY($1::int[])', [nos])).rows;
  // spec trend-meetings-places P1: two different areas, so `area` reads booths.area (not the village)
  await st.query(`UPDATE booths SET block = 'Test Block', block_local = 'ਟੈਸਟ', area_local = 'ਖੇਤਰ', area = 'Test area ' || part_no WHERE ac_no = 66 AND part_no = ANY($1::int[])`, [nos]);
});
afterAll(async () => {
  await st.query(`UPDATE booths SET block = NULL, block_local = NULL, area_local = NULL WHERE ac_no = 66 AND part_no = ANY($1::int[])`, [nos]);
  for (const a of areas) await st.query('UPDATE booths SET area = $2 WHERE ac_no = 66 AND part_no = $1', [a.part_no, a.area]);
  await st.end();
  await app.close();
  await closeAll();
});

describe('K1 block scope', () => {
  it('TC-BK-1 booth-stats?block= returns only that block, with block / Punjabi names', async () => {
    const r = (await adm.get(`/v1/m/${mid}/booth-stats?block=${encodeURIComponent('Test Block')}`)).json();
    expect(r.booths.map((b: { no: number }) => b.no).sort()).toEqual([...nos].sort());
    expect(r.booths[0]).toMatchObject({ block: 'Test Block', blockLocal: 'ਟੈਸਟ', areaLocal: 'ਖੇਤਰ' });
  });
  it('TC-BK-2 dashboard?block= totals = those booths', async () => {
    const bs = (await adm.get(`/v1/m/${mid}/booth-stats?block=${encodeURIComponent('Test Block')}`)).json().booths as { total: number }[];
    const d = (await adm.get(`/v1/m/${mid}/dashboard?block=${encodeURIComponent('Test Block')}`)).json();
    expect(d.totals.total).toBe(bs.reduce((a, b) => a + b.total, 0));
  });
});

describe('M1–M3 booth metadata plan', () => {
  const db: DbBooth[] = [
    { part_no: 1, name: 'PLATA', name_local: 'ਪਲਾਟਾ', area: 'Anandpur Sahib', area_local: null, block: null, block_local: null, lat: '31.263083', lng: '76.349800', location_source: 'gps' },
    { part_no: 2, name: 'HARIPUR', name_local: 'ਹਰੀਪੁਰ', area: 'Anandpur Sahib', area_local: null, block: null, block_local: null, lat: null, lng: null, location_source: null },
  ];
  const row = (o: Partial<SheetRow> = {}): SheetRow => ({ ac: 50, no: 1, name: 'Plata', nameLocal: 'ਪਲਾਟਾ', area: 'Plata', areaLocal: 'ਪਲਾਟਾ', block: 'Nurpur Bedi', lat: 31.2630827603614, lng: 76.34980045259, ...o });
  const blocks = { 'Nurpur Bedi': 'ਨੂਰਪੁਰ ਬੇਦੀ' };
  it('TC-MT-2 only differing fields change', () => {
    const p = planBoothMeta(50, [row(), row({ no: 2, name: 'Haripur', nameLocal: 'ਹਰੀਪੁਰ', lat: 31.2591, lng: 76.3461 })], db, blocks);
    expect(p[0]).toEqual({ part_no: 1, set: { name: 'Plata', area: 'Plata', area_local: 'ਪਲਾਟਾ', block: 'Nurpur Bedi', block_local: 'ਨੂਰਪੁਰ ਬੇਦੀ' },
      old: { name: 'PLATA', area: 'Anandpur Sahib', area_local: null, block: null, block_local: null } });
    expect(p[1].set).toMatchObject({ lat: '31.259100', lng: '76.346100' });
  });
  it('TC-MT-1 any problem refuses the whole sheet', () => {
    const bad = [row({ ac: 51 }), row({ no: 1 }), row({ no: 9 }), row({ no: 2, nameLocal: 'ਹੋਰ', name: 'Haripur', lat: 12, block: 'Elsewhere' })];
    let msg = '';
    try { planBoothMeta(50, bad, db, blocks); } catch (e) { msg = (e as Error).message; }
    for (const s of ['expected 50', 'appears twice', 'does not exist', 'outside the state', 'no Punjabi name', 'Punjabi name']) expect(msg).toContain(s);
  });
  it('TC-MT-3 after the change the plan is empty', () => {
    const done = db.map((b) => ({ ...b }));
    for (const p of planBoothMeta(50, [row()], done, blocks)) Object.assign(done.find((b) => b.part_no === p.part_no)!, p.set);
    expect(planBoothMeta(50, [row()], done, blocks)).toEqual([]);
  });
});
