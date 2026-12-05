/** TC-TM2-1..5 (docs/test-cases/trend-multi.md): zone trend works; several zones / blocks / booths combined. */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { app, call, login, membership, start } from './helpers.js';

let st: pg.Client;
let adm: ReturnType<typeof call>;
let mid: string;
let partyId: string;
let zoneId: string;
let saved: { part_no: number; block: string | null }[] = [];
let zoned113: { booth_id: string; zone_id: string }[] = [];

const HEAD = 'AC No.,Assembly Constituency,POLLING STATION-NUMBER,Polling Station Name,District,Tehsil,Village,State,JVP Votes,INC Votes,SAD Votes,Other Votes,Total Votes,Current Voters,Year';
const ROWS = [
  '66,Rampur,101,School A,Rampur,T1,Alpha,Punjab,450,200,80,20,750,1050,2022',
  '66,Rampur,112,School B,Rampur,T1,Beta,Punjab,320,300,60,20,700,1050,2022',
  '66,Rampur,113,School C,Rampur,T2,Gamma,Punjab,150,350,80,20,600,950,2022',
];
const trend = async (qs: string) => {
  const r = await adm.get(`/v1/m/${mid}/trend?${qs}`);
  expect(r.statusCode).toBe(200);
  return r.json();
};
const kids = (d: { children: { key: string }[] }) => d.children.map((c) => c.key).sort();
const ours = (d: { years: { ours: number }[] }) => d.years.at(-1)!.ours;

beforeAll(async () => {
  await start();
  st = new pg.Client({ connectionString: superUrl('t_elvote_pb') });
  await st.connect();
  const a = (await login('9000000002')).token;
  adm = call(a);
  mid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  partyId = (await adm.get('/v1/me')).json().memberships.find((m: { id: string }) => m.id === mid).partyId;
  const sup = call((await login('9000000001')).token);
  expect((await sup.post('/v1/admin/past-results', { stateCode: 'PB', csv: [HEAD, ...ROWS].join('\n') })).statusCode).toBe(200);
  saved = (await st.query('SELECT part_no, block FROM booths WHERE ac_no = 66 AND part_no IN (101, 112, 113)')).rows;
  await st.query(`UPDATE booths SET block = 'Multi A' WHERE ac_no = 66 AND part_no = 101`);
  await st.query(`UPDATE booths SET block = 'Multi B' WHERE ac_no = 66 AND part_no IN (112, 113)`);
  // booth 113 in no zone, so "No zone" has a booth
  zoned113 = (await st.query(`DELETE FROM zone_booths WHERE party_id = $1 AND booth_id IN (SELECT id FROM booths WHERE ac_no = 66 AND part_no = 113) RETURNING booth_id, zone_id`, [partyId])).rows;
  zoneId = (await st.query<{ id: string }>(
    `INSERT INTO zones (party_id, ac_no, number, name) VALUES ($1, 66, 97, 'Trend zone') RETURNING id`, [partyId])).rows[0].id;
  await st.query(
    `INSERT INTO zone_booths (party_id, booth_id, zone_id) SELECT $1, id, $2 FROM booths WHERE ac_no = 66 AND part_no IN (101, 112)
     ON CONFLICT (party_id, booth_id) DO UPDATE SET zone_id = EXCLUDED.zone_id`, [partyId, zoneId]);
});

afterAll(async () => {
  for (const b of saved) await st.query('UPDATE booths SET block = $2 WHERE ac_no = 66 AND part_no = $1', [b.part_no, b.block]);
  await st.query('DELETE FROM zones WHERE id = $1', [zoneId]);
  for (const z of zoned113) await st.query('INSERT INTO zone_booths (party_id, booth_id, zone_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [partyId, z.booth_id, z.zone_id]);
  await st.end();
  await app.close();
  await closeAll();
});

describe('zone trend', () => {
  it('TC-TM2-1 a zone is offered and its trend covers its booths', async () => {
    const a = await trend('level=assembly');
    expect(a.places.zones.map((z: { key: string }) => z.key)).toEqual(expect.arrayContaining([zoneId, 'none']));
    const z = await trend(`level=zone&key=${zoneId}`);
    expect(z.name).toBe('Trend zone');
    expect(kids(z)).toEqual(['101', '112']);
    expect(z.years.length).toBeGreaterThan(0);
  });
});

describe('S1-S4 weak / moderate / strong', () => {
  it('TC-TM2-7 every booth in the Trend list carries the same strength as the Map', async () => {
    const a = await trend('level=assembly');
    const g = Object.fromEntries(a.places.booths.map((b: { key: string; strength: string }) => [b.key, b.strength]));
    const map = (await adm.get(`/v1/m/${mid}/map`)).json();
    const mg = Object.fromEntries((map.booths ?? map).map((b: { no: number; strength: string }) => [String(b.no), b.strength]));
    for (const k of ['101', '112', '113']) expect(g[k]).toBe(mg[k]);
    // our share: 101 = 60 % → Strong, 112 = 45.7 % → Strong, 113 = 25 % → Moderate (unless the admin set it)
    expect(['S', 'M', 'W']).toContain(g['113']);
  });
});

describe('P1-P4 strength follows the party and every place', () => {
  const st8 = (d: { places: { booths: { key: string; strength: string }[] } }) => Object.fromEntries(d.places.booths.map((b) => [b.key, b.strength]));
  it('TC-TM2-10 strength uses the selected party', async () => {
    const inc = st8(await trend('level=assembly&party=INC'));
    const jvp = st8(await trend('level=assembly&party=JVP'));
    // Another party: its own share — INC 113: 350 / 600 = 58 %, 101: 200 / 750 = 27 %, SAD everywhere < 20 %.
    expect({ inc113: inc['113'], inc101: inc['101'] }).toEqual({ inc113: 'S', inc101: 'M' });
    expect(Object.values(st8(await trend('level=assembly&party=SAD'))).every((v) => v === 'W')).toBe(true);
    // The team's own party (JVP): exactly the Map (incl. any admin setting).
    const map = (await adm.get(`/v1/m/${mid}/map`)).json();
    const mg = Object.fromEntries((map.booths ?? map).map((b: { no: number; strength: string }) => [String(b.no), b.strength]));
    for (const k of ['101', '112', '113']) expect(jvp[k]).toBe(mg[k]);
  });

  it('TC-TM2-11 the Map setting counts only for the team party', async () => {
    expect((await adm.put(`/v1/m/${mid}/booths/101/strength`, { strength: 'W' })).statusCode).toBe(200);
    try {
      expect(st8(await trend('level=assembly'))['101']).toBe('W');
      expect(st8(await trend('level=assembly&party=INC'))['101']).toBe('M');
      const b = await trend('level=booth&key=101');
      expect(b.strength).toBe('W');
    } finally {
      await adm.del(`/v1/m/${mid}/booths/101/strength`);
    }
  });

  it('TC-TM2-12 places and their rows carry a strength', async () => {
    const blk = await trend(`level=block&key=${encodeURIComponent('Multi B')}&party=INC`);
    expect(blk.strength).toBe('S'); // INC (300 + 350) / 1300 = 50 %
    expect(Object.fromEntries(blk.children.map((c: { key: string; strength: string }) => [c.key, c.strength]))).toEqual({ 112: 'S', 113: 'S' });
    const two = await trend(`level=block&keys=${encodeURIComponent('Multi A')}&keys=${encodeURIComponent('Multi B')}&party=SAD`);
    expect(two.strength).toBe('W'); // SAD ≈ 9.8 %
    const asm = await trend('level=assembly&party=JVP');
    expect(['S', 'M', 'W']).toContain(asm.strength);
    expect(asm.children.every((c: { strength: string | null }) => c.strength === null || ['S', 'M', 'W'].includes(c.strength))).toBe(true);
  });
});

describe('T1/T2 several places combined', () => {
  it('TC-TM2-2 several booths: one combined result, booths listed', async () => {
    const one = await trend('level=booth&key=112');
    const two = await trend('level=booth&keys=112&keys=113');
    expect(kids(two)).toEqual(['112', '113']);
    expect(two.name).toBe('112, 113');
    // 112 + 113: JVP (320 + 150) / (700 + 600) = 36.2 %
    expect(ours(two)).toBeCloseTo(36.2, 0);
    expect(ours(two)).not.toBe(ours(one));
    expect(two.toWin).toBeUndefined();
  });

  it('TC-TM2-3 several blocks', async () => {
    const d = await trend(`level=block&keys=${encodeURIComponent('Multi A')}&keys=${encodeURIComponent('Multi B')}`);
    expect(kids(d)).toEqual(['101', '112', '113']);
    expect(d.name).toBe('Multi A, Multi B');
  });

  it('TC-TM2-4 several zones (incl. "No zone")', async () => {
    const d = await trend(`level=zone&keys=${zoneId}&keys=none`);
    const none = await trend('level=zone&key=none');
    expect(kids(d)).toEqual([...new Set(['101', '112', ...kids(none)])].sort());
    expect(d.name).toBe('Trend zone, No zone');
  });

  it('TC-TM2-5 one key in keys = the single place (booth keeps To win)', async () => {
    const d = await trend('level=booth&keys=112');
    expect(d.name).toContain('112');
    expect(d.toWin).toBeDefined();
    expect((await adm.get(`/v1/m/${mid}/trend?level=booth&keys=999`)).statusCode).toBe(404);
    expect((await adm.get(`/v1/m/${mid}/trend?level=block`)).statusCode).toBe(422);
  });
});
