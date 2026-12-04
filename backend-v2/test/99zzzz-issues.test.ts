/** TC-IS-* (docs/test-cases/issues.md): booth issues, scoped per team and per volunteer booth. */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { app, call, login, membership, start } from './helpers.js';

let core: pg.Client;
let st: pg.Client;
let sup: ReturnType<typeof call>, amit: ReturnType<typeof call>, suresh: ReturnType<typeof call>, rekha: ReturnType<typeof call>;
let supTok: string, amitTok: string, sureshTok: string, rekhaTok: string;
let a66: string, a50: string, v66: string, r66: string, pc66: string;
let issueS: string; // Suresh's issue, booth 112

const body = (o: Record<string, unknown> = {}) => ({ id: randomUUID(), booth: 112, category: 'water', title: 'Broken hand pump', ...o });

beforeAll(async () => {
  await start();
  core = new pg.Client({ connectionString: superUrl('t_elvote_core') });
  await core.connect();
  st = new pg.Client({ connectionString: superUrl('t_elvote_pb') });
  await st.connect();
  supTok = (await login('9000000001')).token; sup = call(supTok);
  amitTok = (await login('9000000002')).token; amit = call(amitTok);
  sureshTok = (await login('9000000003')).token; suresh = call(sureshTok);
  rekhaTok = (await login('9000000004')).token; rekha = call(rekhaTok);
  a66 = await membership(amitTok, (m) => m.role === 'admin' && m.acNo === 66);
  a50 = await membership(amitTok, (m) => m.role === 'admin' && m.acNo === 50);
  v66 = await membership(sureshTok, (m) => m.role === 'volunteer' && m.acNo === 66);
  r66 = await membership(rekhaTok, (m) => m.role === 'admin' && m.acNo === 66);
  pc66 = (await amit.get('/v1/me')).json().memberships.find((m: { id: string }) => m.id === a66).partyAcId;
});
afterAll(async () => {
  await st.query('DELETE FROM issues');
  await core.query(`UPDATE party_constituencies SET features = features - 'issues', feature_who = feature_who - 'issues' WHERE id = $1`, [pc66]);
  await core.end();
  await st.end();
  await app.close();
  await closeAll();
});

describe('volunteer (V1–V3)', () => {
  it('TC-IS-1 reports an issue in own booth', async () => {
    const b = body();
    const r = await suresh.post(`/v1/m/${v66}/issues`, b);
    expect(r.statusCode).toBe(200);
    const x = r.json();
    expect(x).toMatchObject({ id: b.id, booth: 112, category: 'water', status: 'open', mine: true });
    expect(x).not.toHaveProperty('hasPhoto');
    expect(x).not.toHaveProperty('photo');
    expect(x.createdBy.role).toBe('volunteer');
    issueS = b.id;
  });

  it('TC-IS-2 resending the same id returns the same issue, one row', async () => {
    const r = await suresh.post(`/v1/m/${v66}/issues`, body({ id: issueS }));
    expect(r.statusCode).toBe(200);
    expect(r.json().id).toBe(issueS);
    expect((await st.query('SELECT count(*)::int AS n FROM issues WHERE id = $1', [issueS])).rows[0].n).toBe(1);
  });

  it('TC-IS-3 other booth is refused', async () => {
    const r = await suresh.post(`/v1/m/${v66}/issues`, body({ booth: 114 }));
    expect(r.statusCode).toBe(403);
    expect(r.json().error).toBe('booth_forbidden');
  });

  it('TC-IS-4 validation', async () => {
    // TC-LC-4: no location (spec location-consent L2)
    for (const o of [{ title: 'ab' }, { title: 'x'.repeat(121) }, { category: 'bogus' }, { details: 'x'.repeat(1001) }, { lat: 30.1, lng: 76.2 }]) {
      expect((await suresh.post(`/v1/m/${v66}/issues`, body(o))).statusCode).toBe(422);
    }
  });

  it('TC-IS-5/6 sees only own booths', async () => {
    expect((await amit.post(`/v1/m/${a66}/issues`, body({ booth: 114, title: 'Street light out' }))).statusCode).toBe(200);
    const list = (await suresh.get(`/v1/m/${v66}/issues`)).json();
    expect(list.issues.length).toBeGreaterThan(0);
    expect(list.issues.every((i: { booth: number }) => [112, 113].includes(i.booth))).toBe(true);
    const r = await suresh.get(`/v1/m/${v66}/issues?booth=114`);
    expect(r.statusCode).toBe(403);
    expect(r.json().error).toBe('booth_forbidden');
  });

  it('TC-IS-7 edits own open issue', async () => {
    const r = await suresh.patch(`/v1/m/${v66}/issues/${issueS}`, { title: 'Hand pump broken near school' });
    expect(r.statusCode).toBe(200);
    expect(r.json().title).toBe('Hand pump broken near school');
  });

  // Changed by spec booth-issues-events-colours A3 (owner 2026-12-03): volunteers may change status in their own booths.
  it('TC-IS-8 can change status in own booth', async () => {
    const r = await suresh.patch(`/v1/m/${v66}/issues/${issueS}`, { status: 'in_progress' });
    expect(r.statusCode).toBe(200);
    expect(r.json().updatedBy.role).toBe('volunteer');
    expect((await suresh.patch(`/v1/m/${v66}/issues/${issueS}`, { status: 'open' })).statusCode).toBe(200);
  });

  it('TC-IS-9 cannot edit someone else’s issue', async () => {
    const id = (await amit.post(`/v1/m/${a66}/issues`, body({ booth: 112, title: 'Drain blocked', category: 'sanitation' }))).json().id;
    const r = await suresh.patch(`/v1/m/${v66}/issues/${id}`, { title: 'changed by volunteer' });
    // spec phones-meetings-search A6: an admin's issue is hidden from volunteers (was: visible, decision 1)
    expect(r.statusCode).toBe(404);
    expect((await suresh.get(`/v1/m/${v66}/issues`)).json().issues.some((i: { id: string }) => i.id === id)).toBe(false);
  });

  it('TC-IS-10 cannot edit once not open', async () => {
    const id = (await suresh.post(`/v1/m/${v66}/issues`, body({ booth: 113, title: 'No water supply' }))).json().id;
    expect((await amit.patch(`/v1/m/${a66}/issues/${id}`, { status: 'in_progress' })).statusCode).toBe(200);
    const r = await suresh.patch(`/v1/m/${v66}/issues/${id}`, { title: 'still no water' });
    expect(r.statusCode).toBe(409);
    expect(r.json().error).toBe('not_open');
  });

  it('TC-IS-11 pending membership gets nothing', async () => {
    await core.query(`UPDATE memberships SET status = 'pending' WHERE id = $1`, [v66]);
    try {
      expect((await suresh.get(`/v1/m/${v66}/issues`)).statusCode).toBe(403);
      expect((await suresh.post(`/v1/m/${v66}/issues`, body())).statusCode).toBe(403);
    } finally {
      await core.query(`UPDATE memberships SET status = 'approved' WHERE id = $1`, [v66]);
    }
  });

  it('TC-IS-12 approved with no booths gets no_booth', async () => {
    const u = (await core.query<{ id: string }>(`INSERT INTO users (mobile, name) VALUES ('9000000088', 'No Booth') RETURNING id`)).rows[0].id;
    const m = (await core.query<{ id: string }>(
      `INSERT INTO memberships (user_id, party_constituency_id, role, status, decided_at) VALUES ($1, $2, 'volunteer', 'approved', now()) RETURNING id`, [u, pc66])).rows[0].id;
    try {
      const nb = call((await login('9000000088')).token);
      const l = await nb.get(`/v1/m/${m}/issues`);
      expect(l.statusCode).toBe(403);
      expect(l.json().error).toBe('no_booth');
      const c = await nb.post(`/v1/m/${m}/issues`, body());
      expect(c.statusCode).toBe(403);
      expect(c.json().error).toBe('no_booth');
    } finally {
      await core.query('DELETE FROM memberships WHERE id = $1', [m]);
    }
  });
});

describe('admin and isolation (A1–A3, O1)', () => {
  let i50: string;
  let rid: string;

  it('TC-IS-13 admin sees the whole assembly', async () => {
    const l = (await amit.get(`/v1/m/${a66}/issues`)).json();
    const ids = l.issues.map((i: { id: string }) => i.id);
    expect(ids).toContain(issueS);
    expect(l.issues.some((i: { booth: number }) => i.booth === 114)).toBe(true);
    expect(l.counts.open + l.counts.in_progress + l.counts.resolved).toBe(l.issues.length);
  });

  it('TC-IS-14 same party, other assembly stays apart', async () => {
    const r = await amit.post(`/v1/m/${a50}/issues`, body({ booth: 5, title: 'AC 50 road damage', category: 'road' }));
    expect(r.statusCode).toBe(200);
    i50 = r.json().id;
    expect((await amit.get(`/v1/m/${a66}/issues`)).json().issues.some((i: { id: string }) => i.id === i50)).toBe(false);
    const l50 = (await amit.get(`/v1/m/${a50}/issues`)).json().issues;
    expect(l50.map((i: { id: string }) => i.id)).toEqual([i50]);
    // an AC 50 issue id cannot be touched through the AC 66 team
    expect((await amit.patch(`/v1/m/${a66}/issues/${i50}`, { status: 'resolved' })).statusCode).toBe(404);
  });

  it('TC-IS-15/16 other party, same assembly sees nothing', async () => {
    rid = (await rekha.post(`/v1/m/${r66}/issues`, body({ booth: 112, title: 'LSD issue', category: 'health' }))).json().id;
    const l = (await rekha.get(`/v1/m/${r66}/issues`)).json().issues;
    expect(l.map((i: { id: string }) => i.id)).toEqual([rid]);
    expect((await amit.get(`/v1/m/${a66}/issues`)).json().issues.some((i: { id: string }) => i.id === rid)).toBe(false);
    expect((await rekha.patch(`/v1/m/${r66}/issues/${issueS}`, { status: 'resolved' })).statusCode).toBe(404);
    expect((await rekha.del(`/v1/m/${r66}/issues/${issueS}`)).statusCode).toBe(404);
  });

  it('TC-IS-17 id of another team is refused', async () => {
    const r = await rekha.post(`/v1/m/${r66}/issues`, body({ id: issueS, title: 'hijack' }));
    expect(r.statusCode).toBe(409);
    expect(r.json().error).toBe('id_taken');
    expect((await st.query('SELECT title FROM issues WHERE id = $1', [issueS])).rows[0].title).toBe('Hand pump broken near school');
  });

  it('TC-IS-18 another person’s membership id is refused', async () => {
    expect((await rekha.get(`/v1/m/${a66}/issues`)).statusCode).toBe(403);
    expect((await suresh.get(`/v1/m/${a66}/issues`)).statusCode).toBe(403);
  });

  it('TC-IS-19 unknown booth', async () => {
    const r = await amit.post(`/v1/m/${a66}/issues`, body({ booth: 9999 }));
    expect(r.statusCode).toBe(404);
    expect(r.json().error).toBe('booth_not_found');
  });

  it('TC-IS-20 filters', async () => {
    const all = (await amit.get(`/v1/m/${a66}/issues`)).json();
    const f = (await amit.get(`/v1/m/${a66}/issues?status=open&booth=112&category=water`)).json();
    expect(f.issues.length).toBeGreaterThan(0);
    expect(f.issues.every((i: { status: string; booth: number; category: string }) => i.status === 'open' && i.booth === 112 && i.category === 'water')).toBe(true);
    expect(f.counts).toEqual(all.counts); // counts are for the whole team
  });

  it('TC-IS-21 resolve then reopen, audited', async () => {
    const r = await amit.patch(`/v1/m/${a66}/issues/${issueS}`, { status: 'resolved' });
    expect(r.json().resolvedAt).toBeTruthy();
    const o = await amit.patch(`/v1/m/${a66}/issues/${issueS}`, { status: 'open' });
    expect(o.json().resolvedAt).toBeNull();
    // the volunteer may also change status now (TC-IS-8), so check the two latest rows (this test's admin changes)
    const a = await core.query(`SELECT actor_role FROM audit_log WHERE action = 'issue.update' AND entity_id = $1 AND details ? 'status' ORDER BY at DESC LIMIT 2`, [issueS]);
    expect(a.rowCount).toBeGreaterThanOrEqual(2);
    expect(a.rows.every((x) => x.actor_role === 'admin')).toBe(true);
  });

  it('TC-IS-22 delete: admin yes, volunteer no', async () => {
    const id = (await suresh.post(`/v1/m/${v66}/issues`, body({ title: 'to delete' }))).json().id;
    const v = await suresh.del(`/v1/m/${v66}/issues/${id}`);
    expect(v.statusCode).toBe(403);
    expect(v.json().error).toBe('admin_only');
    expect((await amit.del(`/v1/m/${a66}/issues/${id}`)).statusCode).toBe(200);
    expect((await suresh.get(`/v1/m/${v66}/issues`)).json().issues.some((i: { id: string }) => i.id === id)).toBe(false);
    expect((await amit.patch(`/v1/m/${a66}/issues/${id}`, { status: 'open' })).statusCode).toBe(404);
  });

  it('TC-IS-23 paging, newest first', async () => {
    for (let i = 0; i < 55; i++) await amit.post(`/v1/m/${a50}/issues`, body({ booth: 1 + (i % 20), title: `Page test ${i}`, category: 'other' }));
    const p1 = (await amit.get(`/v1/m/${a50}/issues?limit=50`)).json();
    expect(p1.issues).toHaveLength(50);
    expect(p1.next).toBeTruthy();
    const p2 = (await amit.get(`/v1/m/${a50}/issues?limit=50&before=${encodeURIComponent(p1.next)}`)).json();
    expect(p2.issues).toHaveLength(6); // 55 + the TC-IS-14 one
    expect(p2.next).toBeNull();
    const ids = [...p1.issues, ...p2.issues].map((i: { id: string }) => i.id);
    expect(new Set(ids).size).toBe(56);
    const times = [...p1.issues, ...p2.issues].map((i: { createdAt: string }) => Date.parse(i.createdAt));
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });
});

describe('super-admin, feature switch, no images (S1, B2)', () => {
  it('TC-IS-24 super-admin works inside the team', async () => {
    const own = (await amit.get(`/v1/m/${a66}/issues`)).json();
    const l = (await sup.get(`/v1/m/${pc66}/issues`)).json();
    expect(l.issues.map((i: { id: string }) => i.id)).toEqual(own.issues.map((i: { id: string }) => i.id));
    const c = await sup.post(`/v1/m/${pc66}/issues`, body({ booth: 120, title: 'Added by provider', category: 'electricity' }));
    expect(c.statusCode).toBe(200);
    expect(c.json().createdBy.role).toBe('super_admin');
    expect((await sup.patch(`/v1/m/${pc66}/issues/${c.json().id}`, { status: 'resolved' })).statusCode).toBe(200);
    const a = await core.query(`SELECT actor_role FROM audit_log WHERE action = 'issue.update' AND entity_id = $1`, [c.json().id]);
    expect(a.rows[0].actor_role).toBe('super_admin');
  });

  it('TC-IS-25 feature off / who = admin', async () => {
    await core.query(`UPDATE party_constituencies SET features = features || '{"issues": false}' WHERE id = $1`, [pc66]);
    expect((await amit.get(`/v1/m/${a66}/issues`)).json().error).toBe('feature_off');
    await core.query(`UPDATE party_constituencies SET features = features - 'issues', feature_who = feature_who || '{"issues": "admin"}' WHERE id = $1`, [pc66]);
    expect((await suresh.get(`/v1/m/${v66}/issues`)).json().error).toBe('feature_off');
    expect((await amit.get(`/v1/m/${a66}/issues`)).statusCode).toBe(200);
    await core.query(`UPDATE party_constituencies SET feature_who = feature_who - 'issues' WHERE id = $1`, [pc66]);
    const me = (await suresh.get('/v1/me')).json();
    expect(me.memberships.find((m: { id: string }) => m.id === v66).features.issues).toBe(true);
  });

  it('TC-IS-26 there is no image upload', async () => {
    expect((await suresh.put(`/v1/m/${v66}/issues/${issueS}/photo`)).statusCode).toBe(404);
    expect((await suresh.get(`/v1/m/${v66}/issues/${issueS}/photo`)).statusCode).toBe(404);
    const cols = await st.query(`SELECT 1 FROM information_schema.columns WHERE table_name = 'issues' AND column_name = 'photo'`);
    expect(cols.rowCount).toBe(0);
    const loc = await st.query(`SELECT 1 FROM information_schema.columns WHERE table_name = 'issues' AND column_name IN ('lat','lng')`);
    expect(loc.rowCount).toBe(0);
  });

  it('TC-IS-28 table has row-level security', async () => {
    const r = await st.query(`SELECT relrowsecurity FROM pg_class WHERE relname = 'issues'`);
    expect(r.rows[0].relrowsecurity).toBe(true);
    const p = await st.query(`SELECT 1 FROM pg_policies WHERE tablename = 'issues' AND policyname = 'party_only'`);
    expect(p.rowCount).toBe(1);
  });

  it('TC-IS-36 daily limit per person', async () => {
    const me = (await rekha.get('/v1/me')).json().user.id as string;
    const party = (await st.query(`SELECT party_id, party_ac_id FROM issues WHERE id = (SELECT id FROM issues WHERE created_by = $1 LIMIT 1)`, [me])).rows[0];
    await st.query(
      `INSERT INTO issues (id, party_id, party_ac_id, ac_no, part_no, category, title, created_by, created_role)
       SELECT gen_random_uuid(), $1, $2, 66, 112, 'other', 'bulk ' || g, $3, 'admin' FROM generate_series(1, 199) g`,
      [party.party_id, party.party_ac_id, me]);
    const r = await rekha.post(`/v1/m/${r66}/issues`, body({ title: 'one too many' }));
    expect(r.statusCode).toBe(429);
    expect(r.json().error).toBe('too_many');
  });
});
