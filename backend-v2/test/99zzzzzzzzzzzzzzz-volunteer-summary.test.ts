/** TC-VS-1..10 (docs/test-cases/volunteer-summary.md). */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { app, call, login, membership, start } from './helpers.js';

let core: pg.Client;
let st: pg.Client;
let adm: ReturnType<typeof call>;
let mid: string;
let pacId: string;
let partyId: string;
const people: { user: string; ms: string; mobile: string; api?: ReturnType<typeof call>; vmid?: string }[] = [
  { user: '', ms: '', mobile: '9000000091' },
  { user: '', ms: '', mobile: '9000000092' },
];
let pendingMs = '';
let pendingUser = '';
let electionId = '';
let driveId = '';
let picked: { id: string; name: string; epic: string | null }[] = [];

const summary = (ms: string, range = 'today', who = adm) => who.get(`/v1/m/${mid}/team/${ms}/summary?range=${range}`);
const change = (p: (typeof people)[number], voterId: string, patch: object) =>
  p.api!.post(`/v1/m/${p.vmid}/voters/${voterId}/changes`, { opId: randomUUID(), clientAt: new Date().toISOString(), patch });

beforeAll(async () => {
  await start();
  core = new pg.Client({ connectionString: superUrl('t_elvote_core') });
  st = new pg.Client({ connectionString: superUrl('t_elvote_pb') });
  await core.connect();
  await st.connect();
  const a = (await login('9000000002')).token;
  adm = call(a);
  mid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  const r = (await core.query<{ party_constituency_id: string; party_id: string }>(
    'SELECT ms.party_constituency_id, pc.party_id FROM memberships ms JOIN party_constituencies pc ON pc.id = ms.party_constituency_id WHERE ms.id = $1', [mid])).rows[0];
  pacId = r.party_constituency_id;
  partyId = r.party_id;
  for (const [i, p] of people.entries()) {
    p.user = (await core.query<{ id: string }>(
      `INSERT INTO users (mobile, name) VALUES ($1, $2) ON CONFLICT (mobile) DO UPDATE SET name = EXCLUDED.name RETURNING id`, [p.mobile, `Summary Volunteer ${i + 1}`])).rows[0].id;
    p.ms = (await core.query<{ id: string }>(
      `INSERT INTO memberships (user_id, party_constituency_id, role, status) VALUES ($1, $2, 'volunteer', 'approved')
       ON CONFLICT (user_id, party_constituency_id) DO UPDATE SET status = 'approved' RETURNING id`, [p.user, pacId])).rows[0].id;
    await core.query('INSERT INTO membership_booths (membership_id, part_no) VALUES ($1, 113) ON CONFLICT DO NOTHING', [p.ms]);
    const tok = (await login(p.mobile)).token;
    p.api = call(tok);
    p.vmid = await membership(tok, (m) => m.role === 'volunteer' && m.acNo === 66);
  }
  pendingUser = (await core.query<{ id: string }>(
    `INSERT INTO users (mobile, name) VALUES ('9000000093', 'Summary Pending') ON CONFLICT (mobile) DO UPDATE SET name = EXCLUDED.name RETURNING id`)).rows[0].id;
  pendingMs = (await core.query<{ id: string }>(
    `INSERT INTO memberships (user_id, party_constituency_id, role, status) VALUES ($1, $2, 'volunteer', 'pending')
     ON CONFLICT (user_id, party_constituency_id) DO UPDATE SET status = 'pending' RETURNING id`, [pendingUser, pacId])).rows[0].id;
  // Voters of booth 113 nobody in the team has marked yet, women first (the drive below targets women).
  picked = (await st.query<{ id: string; name: string; epic: string | null }>(
    `SELECT v.id::text AS id, v.name, v.epic FROM voters v
      WHERE v.ac_no = 66 AND v.part_no = 113 AND v.status IN ('active','added')
        AND NOT EXISTS (SELECT 1 FROM contact_events e WHERE e.ac_no = 66 AND e.voter_id = v.id AND e.party_id = $1)
      ORDER BY (v.gender = 'F') DESC, v.sno LIMIT 8`, [partyId])).rows;
  const [p1, p2] = people;
  expect((await change(p1, picked[0].id, { group: 'our' })).statusCode).toBe(200);
  expect((await change(p1, picked[1].id, { group: 'target' })).statusCode).toBe(200);
  expect((await change(p1, picked[2].id, { mobile: '9876500001' })).statusCode).toBe(200);
  expect((await change(p2, picked[3].id, { group: 'opp' })).statusCode).toBe(200);
});

afterAll(async () => {
  const users = [...people.map((p) => p.user), pendingUser];
  if (driveId) await st.query('DELETE FROM drives WHERE id = $1', [driveId]);
  if (electionId) {
    await st.query('DELETE FROM poll_marks WHERE election_id = $1', [electionId]);
    await st.query('DELETE FROM elections WHERE id = $1', [electionId]);
  }
  await st.query('DELETE FROM issues WHERE created_by = ANY($1::uuid[])', [users]);
  await st.query('DELETE FROM contact_events WHERE user_id = ANY($1::uuid[])', [users]);
  await st.query('DELETE FROM voter_contacts WHERE party_id = $1 AND ac_no = 66 AND voter_id = ANY($2::bigint[])', [partyId, picked.map((p) => p.id)]);
  await st.query('DELETE FROM applied_ops WHERE user_id = ANY($1::uuid[])', [users]).catch(() => undefined);
  await core.query('DELETE FROM sessions WHERE user_id = ANY($1::uuid[])', [users]);
  await core.query('DELETE FROM memberships WHERE user_id = ANY($1::uuid[])', [users]);
  await core.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [users]);
  await st.end();
  await core.end();
  await app.close();
  await closeAll();
});

describe('B1 / A1 the summary of one volunteer', () => {
  it('TC-VS-1 counts today’s work, the 14-day chart and booth coverage', async () => {
    const r = await summary(people[0].ms);
    expect(r.statusCode).toBe(200);
    const s = r.json();
    expect(s).toMatchObject({ membershipId: people[0].ms, name: 'Summary Volunteer 1', booths: [113], range: 'today' });
    expect(s.work).toMatchObject({ voters: 3, our: 1, target: 1, opp: 0, phones: 1 });
    expect(s.work.houses).toBeGreaterThanOrEqual(1);
    expect(s.work.lastActiveAt).toBeTruthy();
    expect(s.daily).toHaveLength(14);
    expect(s.daily[13].voters).toBe(3);
    const b = s.boothCoverage.find((x: { no: number }) => x.no === 113);
    expect(b.met).toBe(3);
    expect(b.total).toBeGreaterThan(3);
  });

  it('TC-VS-2 the range changes the counts', async () => {
    await st.query(
      `INSERT INTO contact_events (at, party_id, ac_no, part_no, voter_id, user_id, change) VALUES (now() - interval '3 days', $1, 66, 113, $2, $3, '{"group":"our"}')`,
      [partyId, picked[4].id, people[0].user]);
    expect((await summary(people[0].ms, 'today')).json().work.voters).toBe(3);
    expect((await summary(people[0].ms, '7d')).json().work.voters).toBe(4);
    expect((await summary(people[0].ms, 'all')).json().work.voters).toBe(4);
  });

  it('TC-VS-3 undo entries are not counted', async () => {
    await st.query(
      `INSERT INTO contact_events (party_id, ac_no, part_no, voter_id, user_id, change, source) VALUES ($1, 66, 113, $2, $3, '{"group":null}', 'undo')`,
      [partyId, picked[5].id, people[0].user]);
    expect((await summary(people[0].ms, 'today')).json().work.voters).toBe(3);
  });

  it('TC-VS-4 only this team’s admins', async () => {
    expect((await summary(people[0].ms, 'today', people[1].api)).statusCode).toBe(403);
    const t2 = (await login('9000000004')).token;
    const mid2 = await membership(t2, (m) => m.acNo === 66);
    const other = call(t2);
    const r = await other.get(`/v1/m/${mid2}/team/${people[0].ms}/summary`);
    expect([403, 404]).toContain(r.statusCode);
  });

  it('TC-VS-5 unknown or pending membership → 404', async () => {
    expect((await summary(randomUUID())).statusCode).toBe(404);
    expect((await summary(pendingMs)).statusCode).toBe(404);
  });

  it('TC-VS-6 rank among the team’s volunteers; none for an admin', async () => {
    const a = (await summary(people[0].ms)).json().rank;
    const b = (await summary(people[1].ms)).json().rank;
    const n = (await core.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM memberships WHERE party_constituency_id = $1 AND role = 'volunteer' AND status = 'approved'`, [pacId])).rows[0].n;
    expect(a.of).toBe(n);
    expect(b.of).toBe(n);
    expect(a.position).toBeLessThan(b.position);
    expect((await summary(mid)).json().rank).toBeNull();
  });

  it('TC-VS-7 task completion for the volunteer’s booths', async () => {
    const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
    const end = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
    const c = await adm.post(`/v1/m/${mid}/drives`, { kind: 'other', customName: 'VS women test', segment: { gender: 'F' }, startsOn: today, endsOn: end, scope: 'booths', booths: [113] }); // spec drive-places D3: sample data already runs a Women task; an own "Other" task (women only) avoids the duplicate rule
    expect(c.statusCode).toBe(200);
    driveId = c.json().id;
    const target = (await st.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM voters WHERE ac_no = 66 AND part_no = 113 AND status IN ('active','added') AND gender = 'F'`)).rows[0].n;
    const done = (await st.query<{ n: number }>(
      `SELECT count(DISTINCT e.voter_id)::int AS n FROM contact_events e JOIN voters v ON v.ac_no = e.ac_no AND v.id = e.voter_id
        WHERE e.ac_no = 66 AND e.user_id = $1 AND e.source <> 'undo' AND v.gender = 'F' AND v.part_no = 113 AND e.at >= $2::date - interval '5 hours 30 minutes'`,
      [people[0].user, today])).rows[0].n;
    const s = (await summary(people[0].ms)).json();
    const item = s.tasks.items.find((x: { id: string }) => x.id === driveId);
    expect(item).toMatchObject({ target, done, status: 'ongoing' });
    expect(item.pct).toBe(target ? Math.round((done / target) * 100) : 0);
    expect(s.tasks.target).toBeGreaterThanOrEqual(target);
  });

  it('TC-VS-8 polling day only when there is data', async () => {
    expect((await summary(people[1].ms)).json().pollDay).toBeNull();
    electionId = (await st.query<{ id: string }>(`INSERT INTO elections (kind, name, poll_date, status) VALUES ('bye', 'Summary test', '2026-01-10', 'done') RETURNING id`)).rows[0].id;
    await st.query(`INSERT INTO poll_marks (election_id, party_id, ac_no, voter_id, part_no, marked_by) VALUES ($1, $2, 66, $3, 113, $4)`,
      [electionId, partyId, picked[6].id, people[1].user]);
    expect((await summary(people[1].ms)).json().pollDay).toMatchObject({ marked: 1 });
  });

  it('TC-VS-9 issues reported', async () => {
    const r = await people[0].api!.post(`/v1/m/${people[0].vmid}/issues`, { id: randomUUID(), booth: 113, category: 'road', title: 'Broken road near school' });
    expect(r.statusCode).toBe(200);
    expect((await summary(people[0].ms)).json().issues).toMatchObject({ open: 1, inProgress: 0, resolved: 0 });
  });

  it('TC-VS-10 no voter names or EPIC numbers in the answer', async () => {
    const body = (await summary(people[0].ms, 'all')).body;
    for (const v of picked.slice(0, 5)) {
      expect(body).not.toContain(v.name);
      if (v.epic) expect(body).not.toContain(v.epic);
    }
  });
});
