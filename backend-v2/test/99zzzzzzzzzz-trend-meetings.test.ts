/** TC-TP / TC-MS / TC-EV / TC-TR / TC-HV / TC-MP (docs/test-cases/trend-meetings-places.md). */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { processDirty } from '../src/lib/stats.js';
import { app, call, login, membership, start } from './helpers.js';

let st: pg.Client;
let adm: ReturnType<typeof call>;
let vol: ReturnType<typeof call>;
let mid: string;
let vmid: string;
let partyId: string;
let saved: { part_no: number; area: string | null; area_local: string | null; block: string | null; locality: string | null }[] = [];
const made: string[] = [];

const HEAD = 'AC No.,Assembly Constituency,POLLING STATION-NUMBER,Polling Station Name,District,Tehsil,Village,State,JVP Votes,INC Votes,SAD Votes,Other Votes,Total Votes,Current Voters,Year';
const ROWS = [
  '66,Rampur,101,School A,Rampur,T1,Alpha,Punjab,450,200,80,20,750,1050,2022',
  '66,Rampur,112,School B,Rampur,T1,Beta,Punjab,320,300,60,20,700,1050,2022',
  '66,Rampur,113,School C,Rampur,T2,Gamma,Punjab,150,350,80,20,600,950,2022',
];
const iso = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();
const ev = (place: Record<string, unknown>, from: number, title = 'Meeting test') =>
  ({ kind: 'personal', title, startsAt: iso(from), endsAt: iso(from + 1), place, contactName: 'Ram', contactPhone: '9876543210', remindMin: 0 });

beforeAll(async () => {
  await start();
  st = new pg.Client({ connectionString: superUrl('t_elvote_pb') });
  await st.connect();
  const a = (await login('9000000002')).token;
  const v = (await login('9000000003')).token;
  adm = call(a);
  vol = call(v);
  mid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  vmid = await membership(v, (m) => m.role === 'volunteer' && m.acNo === 66);
  partyId = (await adm.get('/v1/me')).json().memberships.find((m: { id: string }) => m.id === mid).partyId;
  const sup = call((await login('9000000001')).token);
  expect((await sup.post('/v1/admin/past-results', { stateCode: 'PB', csv: [HEAD, ...ROWS].join('\n') })).statusCode).toBe(200);
  saved = (await st.query('SELECT part_no, area, area_local, block, locality FROM booths WHERE ac_no = 66')).rows;
  // One placeholder area for the whole AC → area falls back to locality (P1).
  await st.query(`UPDATE booths SET area = 'Placeholder', block = NULL WHERE ac_no = 66`);
  await st.query(`UPDATE booths SET locality = 'Vill ' || part_no WHERE ac_no = 66`);
  await st.query(`UPDATE booths SET block = 'Blk One' WHERE ac_no = 66 AND part_no IN (101, 112)`);
});
afterAll(async () => {
  for (const b of saved) await st.query('UPDATE booths SET area = $2, area_local = $3, block = $4, locality = $5 WHERE ac_no = 66 AND part_no = $1', [b.part_no, b.area, b.area_local, b.block, b.locality]);
  if (made.length) await st.query('DELETE FROM team_events WHERE id = ANY($1::uuid[])', [made]);
  await st.end();
  await app.close();
  await closeAll();
});

describe('P1 one Area', () => {
  it('TC-TP-1 one placeholder area → area = locality', async () => {
    const r = (await adm.get(`/v1/m/${mid}/booth-stats`)).json().booths as { no: number; area: string }[];
    expect(r.length).toBeGreaterThan(0);
    for (const b of r) expect(b.area).toBe(`Vill ${b.no}`);
    const one = (await adm.get(`/v1/m/${mid}/booth-stats?area=${encodeURIComponent('Vill 112')}`)).json().booths;
    expect(one.map((b: { no: number }) => b.no)).toEqual([112]);
  });
  it('TC-TP-2 two or more areas → booths.area', async () => {
    await st.query(`UPDATE booths SET area = CASE WHEN part_no % 2 = 0 THEN 'Even' ELSE 'Odd' END WHERE ac_no = 66`);
    try {
      const r = (await adm.get(`/v1/m/${mid}/booth-stats?area=Even`)).json().booths as { no: number; area: string }[];
      expect(r.length).toBeGreaterThan(0);
      for (const b of r) expect(b.area).toBe('Even');
    } finally {
      await st.query(`UPDATE booths SET area = 'Placeholder' WHERE ac_no = 66`);
    }
  });
});

describe('B2 event places', () => {
  it('TC-EV-1 block and area meetings are saved; unknown block → 404', async () => {
    const b = await adm.post(`/v1/m/${mid}/events`, ev({ level: 'block', block: 'Blk One' }, 2));
    expect(b.statusCode).toBe(200);
    made.push(b.json().id);
    expect(b.json().place).toMatchObject({ level: 'block', block: 'Blk One' });
    const a = await adm.post(`/v1/m/${mid}/events`, ev({ level: 'area', area: 'Vill 113' }, 3));
    expect(a.statusCode).toBe(200);
    made.push(a.json().id);
    expect((await adm.post(`/v1/m/${mid}/events`, ev({ level: 'block', block: 'Nowhere' }, 2))).statusCode).toBe(404);
  });
  it('TC-EV-2 a volunteer sees no meetings, not even in their block (spec phones-meetings-search A5)', async () => {
    const d = new Date().toISOString().slice(0, 10);
    const e = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    const list = (await vol.get(`/v1/m/${vmid}/events?from=${d}&to=${e}`)).json().events as { place: { level: string } }[];
    expect(list).toHaveLength(0);
  });
});

describe('B1 meetings summary', () => {
  let zoneId = '';
  beforeAll(async () => {
    // past booth meeting (completed): insert directly (the API refuses past times)
    const p = await st.query<{ id: string }>(
      `INSERT INTO team_events (party_id, party_ac_id, ac_no, kind, title, starts_at, ends_at, place_level, part_no, contact_name, contact_phone, created_by)
       SELECT $1, e.party_ac_id, 66, 'personal', 'Done meeting', now() - interval '3 hours', now() - interval '2 hours', 'booth', 112, 'Ram', '9876543210', e.created_by
         FROM team_events e WHERE e.id = $2 RETURNING id`, [partyId, made[0]]);
    made.push(p.rows[0].id);
    const c = await adm.post(`/v1/m/${mid}/events`, ev({ level: 'booth', booth: 112 }, 5, 'To cancel'));
    made.push(c.json().id);
    expect((await adm.del(`/v1/m/${mid}/events/${c.json().id}`)).statusCode).toBe(200);
    const z = await st.query<{ zone_id: string }>(`SELECT zb.zone_id FROM zone_booths zb JOIN booths b ON b.id = zb.booth_id WHERE b.ac_no = 66 AND b.part_no = 112 AND zb.party_id = $1`, [partyId]);
    zoneId = z.rows[0]?.zone_id ?? '';
  });
  it('TC-MS-1 scheduled / completed / cancelled for the assembly', async () => {
    const s = (await adm.get(`/v1/m/${mid}/events/summary`)).json();
    expect(s.completed).toBeGreaterThanOrEqual(1);
    expect(s.cancelled).toBeGreaterThanOrEqual(1);
    expect(s.scheduled).toBeGreaterThanOrEqual(2);
  });
  it('TC-MS-2 place rule: booth 112 meetings count in block and booth 112, not booth 113', async () => {
    const b112 = (await adm.get(`/v1/m/${mid}/events/summary?booth=112`)).json();
    expect(b112).toMatchObject({ completed: 1, cancelled: 1, scheduled: 0 });
    const blk = (await adm.get(`/v1/m/${mid}/events/summary?block=${encodeURIComponent('Blk One')}`)).json();
    expect(blk).toMatchObject({ completed: 1, cancelled: 1, scheduled: 1 });
    const b113 = (await adm.get(`/v1/m/${mid}/events/summary?booth=113`)).json();
    expect(b113).toMatchObject({ completed: 0, cancelled: 0, scheduled: 0 });
    const ar = (await adm.get(`/v1/m/${mid}/events/summary?area=${encodeURIComponent('Vill 113')}`)).json();
    expect(ar).toMatchObject({ scheduled: 1 });
    if (zoneId) expect((await adm.get(`/v1/m/${mid}/events/summary?zone=${zoneId}`)).json().completed).toBeGreaterThanOrEqual(1);
  });
  it('TC-MS-3 list=cancelled returns only cancelled meetings', async () => {
    const s = (await adm.get(`/v1/m/${mid}/events/summary?booth=112&list=cancelled`)).json();
    expect(s.items.map((x: { title: string }) => x.title)).toEqual(['To cancel']);
  });
  it('TC-MS-4 volunteers cannot read the summary', async () => {
    expect((await vol.get(`/v1/m/${vmid}/events/summary`)).statusCode).toBe(403);
  });
  it('TC-MP-1 map gives completed meetings per booth', async () => {
    const r = (await adm.get(`/v1/m/${mid}/map`)).json() as { no: number; meetingsDone: number }[];
    expect(r.find((b) => b.no === 112)?.meetingsDone).toBe(1);
    expect(r.find((b) => b.no === 113)?.meetingsDone).toBe(0);
  });
});

describe('B3 trend places', () => {
  it('TC-TR-1 level=block covers the block booths', async () => {
    const b = (await adm.get(`/v1/m/${mid}/trend?level=block&key=${encodeURIComponent('Blk One')}`)).json();
    expect(b.children.map((c: { key: string }) => c.key).sort()).toEqual(['101', '112']);
    const a = (await adm.get(`/v1/m/${mid}/trend?level=area&key=${encodeURIComponent('Vill 113')}`)).json();
    expect(a.children.map((c: { key: string }) => c.key)).toEqual(['113']);
  });
  it('TC-TR-2 booth names come from the booths table with the number', async () => {
    const name = (await st.query<{ name: string }>('SELECT name FROM booths WHERE ac_no = 66 AND part_no = 112')).rows[0].name;
    const b = (await adm.get(`/v1/m/${mid}/trend?level=booth&key=112`)).json();
    expect(b.name).toBe(`112 · ${name}`);
    const blk = (await adm.get(`/v1/m/${mid}/trend?level=block&key=${encodeURIComponent('Blk One')}`)).json();
    expect(blk.children.find((c: { key: string }) => c.key === '112').name).toBe(`112 · ${name}`);
  });
  it('TC-TR-3 assembly level lists the places', async () => {
    const b = (await adm.get(`/v1/m/${mid}/trend?level=assembly`)).json();
    expect(b.places.blocks.map((x: { key: string }) => x.key)).toEqual(['Blk One']);
    expect(b.places.areas.map((x: { key: string }) => x.key)).toEqual(['Vill 101', 'Vill 112', 'Vill 113']);
    expect(b.places.booths.map((x: { key: string }) => x.key)).toEqual(['101', '112', '113']);
    expect(Array.isArray(b.places.zones)).toBe(true);
  });
  it('TC-TR-4 old level=village still answers', async () => {
    expect((await adm.get(`/v1/m/${mid}/trend?level=village&key=Alpha`)).statusCode).toBe(200);
  });
});

describe('B4 house voters', () => {
  it('TC-HV-1 voters per band add up to total and are returned', async () => {
    await st.query('INSERT INTO stats_dirty (party_id, booth_id) SELECT party_id, booth_id FROM stats_booth WHERE ac_no = 66 AND party_id = $1 ON CONFLICT DO NOTHING', [partyId]);
    while (await processDirty(500));
    const r = (await st.query(`SELECT total, house_voters_xl + house_voters_l + house_voters_m + house_voters_s AS hv FROM stats_booth WHERE ac_no = 66 AND party_id = $1`, [partyId])).rows;
    for (const x of r) expect(x.hv).toBe(x.total);
    const d = (await adm.get(`/v1/m/${mid}/dashboard`)).json().totals;
    expect(d.houseVotersXl + d.houseVotersL + d.houseVotersM + d.houseVotersS).toBe(d.total);
  });
});
