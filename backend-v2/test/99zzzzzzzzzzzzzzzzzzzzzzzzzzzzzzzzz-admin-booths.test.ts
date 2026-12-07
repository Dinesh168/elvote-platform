/** TC-AB-1 … TC-AB-14 (docs/test-cases/admin-booths.md): a team admin manages a volunteer's booths, safely. */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { app, call, login, membership, start } from './helpers.js';

type Member = { membershipId: string; userId: string; name: string; mobile: string | null; role: string; status: string; booths: number[] };

let core: pg.Client;
let sup: ReturnType<typeof call>;
let adm: ReturnType<typeof call>;
let amid: string; // admin's membership (Jan Vikas Party, AC 66)
let team: string; // party_constituency id
let tmid: string; // test volunteer's membership id
let tuser: string;
let vol: ReturnType<typeof call>; // test volunteer
const NAME = 'Admin Booth Test';
const MOBILE = '9811100095';

const teamList = async (status = 'approved') => (await adm.get(`/v1/m/${amid}/team?status=${status}`)).json() as Member[];
const boothsOf = async () => (await core.query<{ part_no: number }>('SELECT part_no FROM membership_booths WHERE membership_id = $1 ORDER BY part_no', [tmid])).rows.map((r) => r.part_no);
const history = async () => (await core.query<{ part_no: number; from_at: Date; to_at: Date | null }>(
  'SELECT part_no, from_at, to_at FROM membership_booth_history WHERE membership_id = $1 ORDER BY part_no, from_at', [tmid])).rows;
const put = (booths: number[], before: number[] | undefined, who = adm, mid = tmid) =>
  who.put(`/v1/m/${amid}/team/${mid}/booths`, before ? { booths, before } : { booths });
const voterOf = async (booth: number) => ((await adm.get(`/v1/m/${amid}/voters?booth=${booth}`)).json().voters as { id: string }[])[5].id;

beforeAll(async () => {
  await start();
  core = new pg.Client({ connectionString: superUrl('t_elvote_core') });
  await core.connect();
  sup = call((await login('9000000001')).token);
  const a = (await login('9000000002')).token;
  adm = call(a);
  amid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  team = ((await sup.get('/v1/admin/customers')).json() as { id: string; partyName: string; acNo: number }[])
    .find((c) => c.partyName === 'Jan Vikas Party' && c.acNo === 66)!.id;
  const r = await sup.post('/v1/admin/volunteers', { mobile: MOBILE, name: NAME, partyAcId: team, booths: [112, 113] });
  expect(r.statusCode).toBe(200);
  tmid = r.json().membershipId;
  tuser = r.json().userId;
  vol = call((await login(MOBILE)).token);
});
afterAll(async () => {
  await sup.patch(`/v1/admin/customers/${team}`, { features: { editBooths: true } });
  await core.query('UPDATE memberships SET paused = false, paused_by = NULL WHERE id = $1', [tmid]);
  await sup.del(`/v1/admin/customers/${team}/members/${tmid}`);
  await core.end();
  await app.close();
  await closeAll();
});

describe('admin booths', () => {
  it('TC-AB-13a adding a volunteer opens history rows for each booth', async () => {
    const h = await history();
    expect(h.map((x) => x.part_no)).toEqual([112, 113]);
    expect(h.every((x) => x.to_at === null)).toBe(true);
  });

  it('TC-AB-1 approve on an already approved volunteer is refused and changes nothing (AB13)', async () => {
    const r = await adm.post(`/v1/m/${amid}/team/${tmid}/approve`, { booths: [101] });
    expect(r.statusCode).toBe(409);
    expect(r.json().error).toBe('not_pending');
    expect(await boothsOf()).toEqual([112, 113]);
  });

  it('TC-AB-2 approve on a pending request works and opens history (AB13, AB11)', async () => {
    const workers = async () => ((await adm.get(`/v1/m/${amid}/map`)).json() as { no: number; workers: number }[]).find((b) => b.no === 120)?.workers ?? 0;
    const w0 = await workers();
    const u = await core.query<{ id: string }>(`INSERT INTO users (mobile, name) VALUES ('9811100096', 'Pending Booth Test') RETURNING id`);
    const m = await core.query<{ id: string }>(
      `INSERT INTO memberships (user_id, party_constituency_id, role, status) VALUES ($1, $2, 'volunteer', 'pending') RETURNING id`, [u.rows[0].id, team]);
    await core.query('INSERT INTO membership_booths (membership_id, part_no, requested) VALUES ($1, 120, true)', [m.rows[0].id]);
    // TC-AB-14 a pending request is not counted as a volunteer on its booth (AB17)
    expect(await workers()).toBe(w0);
    const r = await adm.post(`/v1/m/${amid}/team/${m.rows[0].id}/approve`, { booths: [120, 121] });
    expect(r.statusCode).toBe(200);
    const h = await core.query('SELECT part_no FROM membership_booth_history WHERE membership_id = $1 AND to_at IS NULL ORDER BY part_no', [m.rows[0].id]);
    expect(h.rows.map((x) => x.part_no)).toEqual([120, 121]);
    expect((await adm.post(`/v1/m/${amid}/team/${m.rows[0].id}/approve`, { booths: [120] })).statusCode).toBe(409);
    await sup.del(`/v1/admin/customers/${team}/members/${m.rows[0].id}`);
    const closed = await core.query('SELECT 1 FROM membership_booth_history WHERE membership_id = $1 AND to_at IS NULL', [m.rows[0].id]);
    expect(closed.rowCount).toBe(0); // TC-AB-13 removing the member closes their history
  });

  it('TC-AB-3 limits: 51 booths refused, deleted booth refused (AB14)', async () => {
    const many = Array.from({ length: 51 }, (_, i) => 101 + i);
    expect((await put(many, [112, 113])).statusCode).toBe(422);
    expect((await adm.post(`/v1/m/${amid}/team/${tmid}/approve`, { booths: many })).statusCode).toBe(422);
    expect((await put([999], [112, 113])).json().error).toBe('booth_invalid');
    expect(await boothsOf()).toEqual([112, 113]);
  });

  it('TC-AB-6 an empty list is refused (AB7)', async () => {
    expect((await put([], [112, 113])).statusCode).toBe(422);
  });

  it('TC-AB-7 a save based on an old list is refused (AB16)', async () => {
    const r = await put([112], [112]);
    expect(r.statusCode).toBe(409);
    expect(r.json().error).toBe('booths_changed');
    expect((await put([112, 113], undefined)).statusCode).toBe(422); // admin route needs `before`
    expect((await sup.put(`/v1/admin/customers/${team}/members/${tmid}/booths`, { booths: [112], before: [112] })).statusCode).toBe(409);
    expect(await boothsOf()).toEqual([112, 113]);
  });

  it('TC-AB-12 booth info lists open tasks with their booths (AB12, AB3)', async () => {
    const day = (n: number) => new Date(Date.now() + n * 86400_000).toISOString().slice(0, 10);
    const d = await adm.post(`/v1/m/${amid}/drives`, { kind: 'other', customName: 'AB12 booth task', startsOn: day(0), endsOn: day(5), scope: 'booths', booths: [112] });
    expect(d.statusCode).toBe(200);
    const r = await adm.get(`/v1/m/${amid}/team/${tmid}/booths`);
    expect(r.statusCode).toBe(200);
    const b = r.json() as { booths: number[]; unsent: number; tasks: { id: string; name: string; parts: number[] | null }[] };
    expect(b.booths).toEqual([112, 113]);
    expect(b.tasks.find((x) => x.id === d.json().id)?.parts).toEqual([112]);
  });

  it('TC-AB-8 / TC-AB-9 add 114, remove 112: history, full log and a notice (AB11, AB2)', async () => {
    const r = await put([113, 114], [112, 113]);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ booths: [113, 114], added: [114], removed: [112] });
    expect(await boothsOf()).toEqual([113, 114]);
    const h = await history();
    expect(h.find((x) => x.part_no === 112)!.to_at).not.toBeNull();
    expect(h.find((x) => x.part_no === 114)!.to_at).toBeNull();
    const a = await core.query<{ details: { before: number[]; after: number[]; added: number[]; removed: number[] } }>(
      `SELECT details FROM audit_log WHERE action = 'member.booths' AND entity_id = $1 ORDER BY id DESC LIMIT 1`, [tmid]);
    expect(a.rows[0].details).toEqual({ before: [112, 113], after: [113, 114], added: [114], removed: [112] });
    const n = await core.query<{ body: string }>(`SELECT body FROM notifications WHERE user_id = $1 AND type = 'booths_changed' ORDER BY created_at DESC LIMIT 1`, [tuser]);
    expect(n.rows[0].body).toContain('114');
    expect(n.rows[0].body).toContain('112');
  });

  it('TC-AB-10 offline work made before the removal is accepted; after, never held, or too old is refused (AB1)', async () => {
    await core.query(`UPDATE membership_booth_history SET from_at = now() - interval '2 days' WHERE membership_id = $1`, [tmid]);
    const vmid = tmid;
    const v112 = await voterOf(112);
    const v101 = await voterOf(101);
    const v115 = await voterOf(115);
    await core.query(`INSERT INTO membership_booth_history (membership_id, part_no, from_at, to_at) VALUES ($1, 115, now() - interval '20 days', now() - interval '15 days')`, [tmid]);
    const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
    const ops = [
      { opId: randomUUID(), voterId: v112, clientAt: ago(60), patch: { group: 'our' } }, // before removal → ok
      { opId: randomUUID(), voterId: v112, clientAt: new Date(Date.now() + 1000).toISOString(), patch: { group: 'opp' } }, // after removal
      { opId: randomUUID(), voterId: v101, clientAt: ago(60), patch: { group: 'our' } }, // never held
      { opId: randomUUID(), voterId: v115, clientAt: ago(16 * 1440), patch: { group: 'our' } }, // held, removed 15 days ago
    ];
    const r = await vol.post(`/v1/m/${vmid}/changes/batch`, { ops });
    expect(r.statusCode).toBe(200);
    const res = r.json().results as { status: string; code?: string }[];
    expect(res.map((x) => x.status)).toEqual(['ok', 'error', 'error', 'error']);
    expect(res.slice(1).every((x) => x.code === 'booth_forbidden')).toBe(true);
  });

  it('TC-AB-11 removing a booth keeps the volunteer\'s work on it (AB10)', async () => {
    const st = await core.query<{ state_code: string }>(`SELECT trim(state_code) AS state_code FROM party_constituencies WHERE id = $1`, [team]);
    const s = new pg.Client({ connectionString: superUrl(`t_elvote_${st.rows[0].state_code.toLowerCase()}`) });
    await s.connect();
    const ev = await s.query('SELECT count(*)::int AS n FROM contact_events WHERE user_id = $1 AND part_no = 112', [tuser]);
    await s.end();
    expect(ev.rows[0].n).toBeGreaterThan(0);
  });

  it('TC-AB-4 / TC-AB-5 admin scope (AB15)', async () => {
    const other = (await teamList()).find((x) => x.role === 'admin')!;
    expect((await put([101], other.booths, adm, other.membershipId)).statusCode).toBe(403);
    expect((await put([101], [113, 114], vol)).statusCode).toBe(403);
    expect((await adm.put(`/v1/m/${amid}/team/${randomUUID()}/booths`, { booths: [101], before: [] })).statusCode).toBe(404);
    await core.query(`UPDATE memberships SET paused = true, paused_by = 'super_admin' WHERE id = $1`, [tmid]);
    expect((await put([113], [113, 114])).json().error).toBe('paused_by_provider');
    await core.query('UPDATE memberships SET paused = false, paused_by = NULL WHERE id = $1', [tmid]);
    expect((await sup.patch(`/v1/admin/customers/${team}`, { features: { editBooths: false } })).statusCode).toBe(200);
    expect((await put([113], [113, 114])).json().error).toBe('feature_off');
    expect((await adm.get(`/v1/m/${amid}/team/${tmid}/booths`)).json().error).toBe('feature_off');
    expect((await sup.patch(`/v1/admin/customers/${team}`, { features: { editBooths: true } })).statusCode).toBe(200);
    expect(await boothsOf()).toEqual([113, 114]);
  });

  it('TC-AB-13 super-admin paths keep history too (AB11)', async () => {
    expect((await sup.put(`/v1/admin/customers/${team}/members/${tmid}/booths`, { booths: [113, 116] })).statusCode).toBe(200);
    expect((await sup.patch(`/v1/admin/memberships/${tmid}`, { reason: 'test history', booths: [116, 117], before: [113, 116] })).statusCode).toBe(200);
    const open = (await history()).filter((x) => x.to_at === null).map((x) => x.part_no);
    expect(open).toEqual([116, 117]);
    const log = await core.query<{ details: { added: number[]; removed: number[] } }>(
      `SELECT details FROM audit_log WHERE action = 'member.update' AND entity_id = $1 ORDER BY id DESC LIMIT 1`, [tmid]);
    expect(log.rows[0].details).toMatchObject({ added: [117], removed: [113] });
  });
});
