/** TC-JC / TC-IB / TC-PC / TC-EV (docs/test-cases/booth-issues-events-colours.md). */
import { createHash, randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { sweepEventReminders } from '../src/lib/teamEvents.js';
import { app, call, login, membership, start } from './helpers.js';

let core: pg.Client;
let st: pg.Client;
let sup: ReturnType<typeof call>, amit: ReturnType<typeof call>, suresh: ReturnType<typeof call>, rekha: ReturnType<typeof call>;
let supTok: string, amitTok: string;
let a66: string, a50: string, v66: string, r66: string, pc66: string, pc50: string;
let amitId: string, sureshId: string;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

beforeAll(async () => {
  await start();
  core = new pg.Client({ connectionString: superUrl('t_elvote_core') });
  await core.connect();
  st = new pg.Client({ connectionString: superUrl('t_elvote_pb') });
  await st.connect();
  supTok = (await login('9000000001')).token; sup = call(supTok);
  amitTok = (await login('9000000002')).token; amit = call(amitTok);
  const sureshTok = (await login('9000000003')).token; suresh = call(sureshTok);
  const rekhaTok = (await login('9000000004')).token; rekha = call(rekhaTok);
  a66 = await membership(amitTok, (m) => m.role === 'admin' && m.acNo === 66);
  a50 = await membership(amitTok, (m) => m.role === 'admin' && m.acNo === 50);
  v66 = await membership(sureshTok, (m) => m.role === 'volunteer' && m.acNo === 66);
  r66 = await membership(rekhaTok, (m) => m.role === 'admin' && m.acNo === 66);
  const me = (await amit.get('/v1/me')).json();
  amitId = me.user.id;
  pc66 = me.memberships.find((m: { id: string }) => m.id === a66).partyAcId;
  pc50 = me.memberships.find((m: { id: string }) => m.id === a50).partyAcId;
  sureshId = (await suresh.get('/v1/me')).json().user.id;
});
afterAll(async () => {
  await st.query('DELETE FROM team_events');
  await st.query('DELETE FROM issues');
  await core.end();
  await st.end();
  await app.close();
  await closeAll();
});

describe('team code (A4, A4b, B1)', () => {
  let code: string;
  it('TC-JC-1 admin creates once; stored encrypted', async () => {
    await core.query('UPDATE join_codes SET revoked_at = now() WHERE party_constituency_id = $1 AND revoked_at IS NULL', [pc50]);
    const r = await amit.post(`/v1/m/${a50}/join-code`);
    expect(r.statusCode).toBe(200);
    code = r.json().code;
    const row = (await core.query('SELECT code_enc FROM join_codes WHERE party_constituency_id = $1 AND revoked_at IS NULL', [pc50])).rows[0];
    expect(row.code_enc).toBeTruthy();
    expect(row.code_enc).not.toContain(code);
  });
  it('TC-JC-2 any admin of the team sees the same code', async () => {
    const r = await amit.get(`/v1/m/${a50}/join-code`);
    expect(r.statusCode).toBe(200);
    expect(r.json().code).toBe(code);
  });
  it('TC-JC-3 admin cannot change it', async () => {
    const r = await amit.post(`/v1/m/${a50}/join-code`);
    expect(r.statusCode).toBe(409);
    expect(r.json().error).toBe('code_exists');
    expect((await call(supTok).post('/v1/join/check', { code })).statusCode).toBe(200);
  });
  it('TC-JC-4 super-admin replaces it; old one stops working', async () => {
    const r = await sup.post(`/v1/m/${pc50}/join-code`);
    expect(r.statusCode).toBe(200);
    const fresh = r.json().code;
    expect(fresh).not.toBe(code);
    expect((await sup.post('/v1/join/check', { code })).statusCode).toBe(422);
    expect((await sup.post('/v1/join/check', { code: fresh })).statusCode).toBe(200);
    expect((await amit.get(`/v1/m/${a50}/join-code`)).json().code).toBe(fresh);
    code = fresh;
  });
  it('TC-JC-5 volunteer and other teams cannot read it', async () => {
    expect((await suresh.get(`/v1/m/${v66}/join-code`)).statusCode).toBe(403);
    expect((await rekha.get(`/v1/m/${a50}/join-code`)).statusCode).toBeGreaterThanOrEqual(403);
  });
  it('TC-JC-6/7 legacy hash-only code is adopted only with the right code', async () => {
    await core.query('UPDATE join_codes SET revoked_at = now() WHERE party_constituency_id = $1 AND revoked_at IS NULL', [pc50]);
    const legacy = 'LEGACY77';
    await core.query('INSERT INTO join_codes (party_constituency_id, code_hash, hint, created_by) VALUES ($1,$2,$3,$4)', [pc50, sha(legacy), '77', amitId]);
    expect((await amit.get(`/v1/m/${a50}/join-code`)).json().code).toBeNull();
    const bad = await amit.put(`/v1/m/${a50}/join-code`, { code: 'WRONG123' });
    expect(bad.statusCode).toBe(409);
    expect(bad.json().error).toBe('code_mismatch');
    expect((await amit.put(`/v1/m/${a50}/join-code`, { code: legacy.toLowerCase() })).statusCode).toBe(200);
    expect((await amit.get(`/v1/m/${a50}/join-code`)).json().code).toBe(legacy);
    expect((await amit.post(`/v1/m/${a50}/join-code`)).statusCode).toBe(409);
  });
});

describe('booth issues flow (A1–A3, V1)', () => {
  let adminIssue: string, other: string;
  it('TC-IB-1 booth filter returns only that booth', async () => {
    adminIssue = randomUUID();
    other = randomUUID();
    expect((await amit.post(`/v1/m/${a66}/issues`, { id: adminIssue, booth: 112, category: 'road', title: 'Pothole near school' })).statusCode).toBe(200);
    expect((await amit.post(`/v1/m/${a66}/issues`, { id: other, booth: 114, category: 'water', title: 'No water supply' })).statusCode).toBe(200);
    const r = (await amit.get(`/v1/m/${a66}/issues?booth=112`)).json();
    expect(r.issues.length).toBeGreaterThan(0);
    expect(r.issues.every((i: { booth: number }) => i.booth === 112)).toBe(true);
  });
  it('TC-IB-2 volunteer cannot read another booth', async () => {
    const r = await suresh.get(`/v1/m/${v66}/issues?booth=114`);
    expect(r.statusCode).toBe(403);
    expect(r.json().error).toBe('booth_forbidden');
  });
  it('TC-IB-3 volunteer changes status of another volunteer’s issue in own booth', async () => {
    // spec phones-meetings-search A6: issues an admin reported are hidden from volunteers → 404
    expect((await suresh.patch(`/v1/m/${v66}/issues/${adminIssue}`, { status: 'resolved' })).statusCode).toBe(404);
    const volIssue = randomUUID();
    await st.query(
      `INSERT INTO issues (id, party_id, party_ac_id, ac_no, part_no, category, title, created_by, created_role)
       SELECT $1, party_id, party_ac_id, ac_no, part_no, category, 'Broken hand pump', $2, 'volunteer' FROM issues WHERE id = $3`,
      [volIssue, randomUUID(), adminIssue]);
    const r = await suresh.patch(`/v1/m/${v66}/issues/${volIssue}`, { status: 'resolved' });
    expect(r.statusCode).toBe(200);
    const x = r.json();
    expect(x.status).toBe('resolved');
    expect(x.resolvedAt).toBeTruthy();
    expect(x.updatedBy).toMatchObject({ name: 'Suresh Kumar', role: 'volunteer' });
  });
  it('TC-IB-4 volunteer cannot touch another booth', async () => {
    expect((await suresh.patch(`/v1/m/${v66}/issues/${other}`, { status: 'resolved' })).statusCode).toBe(404);
  });
  it('TC-IB-5 volunteer cannot see or edit an admin’s issue (A6)', async () => {
    const r = await suresh.patch(`/v1/m/${v66}/issues/${adminIssue}`, { title: 'Changed title' });
    expect(r.statusCode).toBe(404);
    expect((await suresh.get(`/v1/m/${v66}/issues?booth=112`)).json().issues.some((i: { id: string }) => i.id === adminIssue)).toBe(false);
  });
});

describe('party colours (A7, A8)', () => {
  let tp: string;
  it('TC-PC-1 parties have colours', async () => {
    const r = (await sup.get('/v1/admin/parties')).json();
    expect(r.every((p: { colour: string | null }) => p.colour === null || /^#[0-9A-F]{6}$/.test(p.colour))).toBe(true);
    expect(r.find((p: { shortName: string }) => p.shortName === 'JVP').colour).toMatch(/^#[0-9A-F]{6}$/);
  });
  it('TC-PC-2 colour required and valid', async () => {
    expect((await sup.post('/v1/admin/parties', { name: 'Colour Less Party', shortName: 'CLP' })).statusCode).toBe(422);
    expect((await sup.post('/v1/admin/parties', { name: 'Bad Colour Party', shortName: 'BCP', colour: 'red' })).statusCode).toBe(422);
    const ok = await sup.post('/v1/admin/parties', { name: 'Purple Party', shortName: 'PPX', colour: '#6a1b9a' });
    expect(ok.statusCode).toBe(200);
    tp = ok.json().id;
  });
  it('TC-PC-3 two parties cannot share a colour', async () => {
    const r = await sup.post('/v1/admin/parties', { name: 'Copy Party', shortName: 'CPX', colour: '#6A1B9A' });
    expect(r.statusCode).toBe(409);
    expect(r.json().error).toBe('colour_taken');
  });
  it('TC-PC-4 edit colour; admins cannot', async () => {
    expect((await sup.patch(`/v1/admin/parties/${tp}`, { colour: '#4A148C' })).statusCode).toBe(200);
    const r = (await sup.get('/v1/admin/parties')).json();
    expect(r.find((p: { id: string }) => p.id === tp).colour).toBe('#4A148C');
    expect((await amit.patch(`/v1/admin/parties/${tp}`, { colour: '#111111' })).statusCode).toBe(403);
    await core.query('UPDATE parties SET deleted_at = now() WHERE id = $1', [tp]);
  });
  it('TC-PC-5 trend and results map carry party colours', async () => {
    const tr = await amit.get(`/v1/m/${a66}/trend`);
    expect(tr.statusCode).toBe(200);
    const t = tr.json();
    expect(t.colours).toBeTypeOf('object');
    for (const code of t.parties) expect(t.colours[code]).toMatch(/^#[0-9A-F]{6}$/);
    const rm = (await amit.get(`/v1/m/${a66}/results-map`)).json();
    expect(rm.colours).toBeTypeOf('object');
  });
});

describe('team calendar (A5, A6, V3, O1)', () => {
  const at = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();
  const ev = (o: Record<string, unknown> = {}) => ({
    kind: 'outreach', title: 'Ward meeting', startsAt: at(5), endsAt: at(6), place: { level: 'booth', booth: 112 },
    contactName: 'Ravi Kumar', contactPhone: '9876543210', remindMin: 60, ...o,
  });
  let zoneOf112: string, otherZone: string, e112: string, e114: string, eAll: string, eZone: string, eOtherZone: string, eVillage: string;

  beforeAll(async () => {
    const z = await st.query<{ zone_id: string; part_no: number }>(
      `SELECT zb.zone_id, b.part_no FROM zone_booths zb JOIN booths b ON b.id = zb.booth_id JOIN zones z ON z.id = zb.zone_id
        WHERE b.ac_no = 66 AND z.party_id = (SELECT party_id FROM zones WHERE id = zb.zone_id) AND z.ac_no = 66
          AND z.party_id = $1`, [(await core.query('SELECT party_id FROM party_constituencies WHERE id = $1', [pc66])).rows[0].party_id]);
    zoneOf112 = z.rows.find((x) => x.part_no === 112)!.zone_id;
    const mine = new Set(z.rows.filter((x) => x.part_no === 112 || x.part_no === 113).map((x) => x.zone_id));
    otherZone = z.rows.find((x) => !mine.has(x.zone_id))!.zone_id;
  });

  it('TC-EV-1 admin schedules an event', async () => {
    const r = await amit.post(`/v1/m/${a66}/events`, ev());
    expect(r.statusCode).toBe(200);
    const x = r.json();
    e112 = x.id;
    expect(x).toMatchObject({ kind: 'outreach', title: 'Ward meeting', place: { level: 'booth', booth: 112 }, contactName: 'Ravi Kumar', contactPhone: '9876543210', remindMin: 60 });
    const row = (await st.query('SELECT remind_at, starts_at FROM team_events WHERE id = $1', [e112])).rows[0];
    expect(row.starts_at.getTime() - row.remind_at.getTime()).toBe(3600_000);
    e114 = (await amit.post(`/v1/m/${a66}/events`, ev({ title: 'Booth 114 meet', place: { level: 'booth', booth: 114 } }))).json().id;
    eAll = (await amit.post(`/v1/m/${a66}/events`, ev({ kind: 'rally', title: 'Big rally', place: { level: 'assembly' } }))).json().id;
    eZone = (await amit.post(`/v1/m/${a66}/events`, ev({ kind: 'personal', title: 'Zone meet', place: { level: 'zone', zoneId: zoneOf112 } }))).json().id;
    eOtherZone = (await amit.post(`/v1/m/${a66}/events`, ev({ title: 'Other zone', place: { level: 'zone', zoneId: otherZone } }))).json().id;
    eVillage = (await amit.post(`/v1/m/${a66}/events`, ev({ kind: 'door_to_door', title: 'Rampur walk', place: { level: 'village', village: 'Rampur' } }))).json().id;
    for (const id of [e114, eAll, eZone, eOtherZone, eVillage]) expect(id).toBeTruthy();
  });

  it('TC-EV-2 validation', async () => {
    for (const o of [{ title: 'ab' }, { endsAt: at(4) }, { contactPhone: '12345' }, { endsAt: at(40) }, { kind: 'party' }, { remindMin: 30 }, { contactName: 'R' }]) {
      expect((await amit.post(`/v1/m/${a66}/events`, ev(o))).statusCode).toBe(422);
    }
    const past = await amit.post(`/v1/m/${a66}/events`, ev({ startsAt: at(-30), endsAt: at(-29) }));
    expect(past.statusCode).toBe(422);
    expect(past.json().error).toBe('in_past');
  });

  it('TC-EV-3 place must belong to the team', async () => {
    const lsdZone = (await st.query(`SELECT id FROM zones WHERE ac_no = 66 AND party_id <> (SELECT party_id FROM zones WHERE id = $1) LIMIT 1`, [zoneOf112])).rows[0].id;
    expect((await amit.post(`/v1/m/${a66}/events`, ev({ place: { level: 'zone', zoneId: lsdZone } }))).json().error).toBe('zone_not_found');
    expect((await amit.post(`/v1/m/${a66}/events`, ev({ place: { level: 'booth', booth: 999 } }))).json().error).toBe('booth_not_found');
    expect((await amit.post(`/v1/m/${a66}/events`, ev({ place: { level: 'village', village: 'Atlantis' } }))).json().error).toBe('village_not_found');
  });

  it('TC-EV-4 volunteers cannot create, edit or cancel', async () => {
    expect((await suresh.post(`/v1/m/${v66}/events`, ev())).statusCode).toBe(403);
    expect((await suresh.patch(`/v1/m/${v66}/events/${e112}`, { title: 'Changed' })).statusCode).toBe(403);
    expect((await suresh.del(`/v1/m/${v66}/events/${e112}`)).statusCode).toBe(403);
  });

  it('TC-EV-5 volunteers see no meetings (spec phones-meetings-search A5)', async () => {
    const r = await suresh.get(`/v1/m/${v66}/events?from=${at(-24).slice(0, 10)}&to=${at(48).slice(0, 10)}`);
    expect(r.statusCode).toBe(200);
    expect(r.json().events).toHaveLength(0);
    const all = (await amit.get(`/v1/m/${a66}/events?from=${at(-24).slice(0, 10)}&to=${at(48).slice(0, 10)}`)).json().events.map((e: { id: string }) => e.id);
    for (const id of [e112, e114, eAll, eZone, eOtherZone, eVillage]) expect(all).toContain(id);
  });

  it('TC-EV-6 other teams never see or change them', async () => {
    const from = at(-24).slice(0, 10), to = at(48).slice(0, 10);
    expect((await rekha.get(`/v1/m/${r66}/events?from=${from}&to=${to}`)).json().events).toHaveLength(0);
    expect((await amit.get(`/v1/m/${a50}/events?from=${from}&to=${to}`)).json().events).toHaveLength(0);
    expect((await rekha.patch(`/v1/m/${r66}/events/${e112}`, { title: 'Hijack' })).statusCode).toBe(404);
    expect((await amit.patch(`/v1/m/${a50}/events/${e112}`, { title: 'Hijack' })).statusCode).toBe(404);
    expect((await amit.get(`/v1/m/${a66}/events?from=2026-01-01&to=2026-06-30`)).statusCode).toBe(422); // > 62 days
  });

  it('TC-EV-7 editing the time re-arms the reminder', async () => {
    await st.query('UPDATE team_events SET reminded_at = now() WHERE id = $1', [e112]);
    const r = await amit.patch(`/v1/m/${a66}/events/${e112}`, { startsAt: at(7), endsAt: at(8) });
    expect(r.statusCode).toBe(200);
    const row = (await st.query('SELECT remind_at, reminded_at, starts_at FROM team_events WHERE id = $1', [e112])).rows[0];
    expect(row.reminded_at).toBeNull();
    expect(row.starts_at.getTime() - row.remind_at.getTime()).toBe(3600_000);
  });

  it('TC-EV-8 cancel removes it', async () => {
    expect((await amit.del(`/v1/m/${a66}/events/${e114}`)).statusCode).toBe(200);
    const all = (await amit.get(`/v1/m/${a66}/events?from=${at(-24).slice(0, 10)}&to=${at(48).slice(0, 10)}`)).json().events.map((e: { id: string }) => e.id);
    expect(all).not.toContain(e114);
  });

  it('TC-EV-9/10 reminder goes once to admins only (A5); stale ones are skipped', async () => {
    // Make e112 due now, eOtherZone stale (2 h overdue), the rest far in the future.
    await st.query(`UPDATE team_events SET remind_at = now() + interval '10 hours' WHERE party_ac_id = $1`, [pc66]);
    await st.query(`UPDATE team_events SET remind_at = now() - interval '1 minute', reminded_at = NULL WHERE id = $1`, [e112]);
    await st.query(`UPDATE team_events SET remind_at = now() - interval '2 hours', reminded_at = NULL WHERE id = $1`, [eOtherZone]);
    const sent: { eventId: string; userIds: string[] }[] = [];
    await sweepEventReminders(async (userIds, ctx) => { sent.push({ eventId: ctx.eventId, userIds }); });
    const mine = sent.filter((x) => x.eventId === e112);
    expect(mine).toHaveLength(1);
    expect(mine[0].userIds).toContain(amitId);
    expect(mine[0].userIds).not.toContain(sureshId);
    const vol114 = (await core.query(
      `SELECT m.user_id FROM memberships m JOIN membership_booths mb ON mb.membership_id = m.id
        WHERE m.party_constituency_id = $1 AND m.role = 'volunteer' AND mb.part_no = 114 AND NOT mb.requested`, [pc66])).rows.map((x) => x.user_id)
      .filter((u: string) => u !== sureshId);
    for (const u of vol114) expect(mine[0].userIds).not.toContain(u);
    expect(sent.find((x) => x.eventId === eOtherZone)).toBeUndefined();
    expect((await st.query('SELECT reminded_at FROM team_events WHERE id = $1', [e112])).rows[0].reminded_at).not.toBeNull();
    const again: string[] = [];
    await sweepEventReminders(async (_u, ctx) => { again.push(ctx.eventId); });
    expect(again).not.toContain(e112);
  });
});
