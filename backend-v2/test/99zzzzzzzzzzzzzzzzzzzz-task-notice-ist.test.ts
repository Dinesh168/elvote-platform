/** TC-TN-1, TC-TN-2, TC-IST-1, TC-IST-2 (docs/test-cases/web-house-task-ist.md). */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll, core as corePool, statePool } from '../src/db/pools.js';
import { setPushSender, type PushMessage } from '../src/lib/push.js';
import { istToday } from '../src/lib/time.js';
import { app, call, login, membership, start } from './helpers.js';

let core: pg.Client;
let st: pg.Client;
let adm: ReturnType<typeof call>;
let mid: string;
let pacId: string;
const people: { mobile: string; booth: number; user: string; ms: string }[] = [
  { mobile: '9000000071', booth: 113, user: '', ms: '' },
  { mobile: '9000000072', booth: 101, user: '', ms: '' },
];
const sent: PushMessage[] = [];
let driveId = '';

beforeAll(async () => {
  await start();
  core = new pg.Client({ connectionString: superUrl('t_elvote_core') });
  st = new pg.Client({ connectionString: superUrl('t_elvote_pb') });
  await core.connect();
  await st.connect();
  const a = (await login('9000000002')).token;
  adm = call(a);
  mid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  pacId = (await core.query<{ party_constituency_id: string }>('SELECT party_constituency_id FROM memberships WHERE id = $1', [mid])).rows[0].party_constituency_id;
  for (const [i, p] of people.entries()) {
    p.user = (await core.query<{ id: string }>(
      `INSERT INTO users (mobile, name) VALUES ($1, $2) ON CONFLICT (mobile) DO UPDATE SET name = EXCLUDED.name RETURNING id`, [p.mobile, `Task Vol ${i + 1}`])).rows[0].id;
    p.ms = (await core.query<{ id: string }>(
      `INSERT INTO memberships (user_id, party_constituency_id, role, status) VALUES ($1, $2, 'volunteer', 'approved')
       ON CONFLICT (user_id, party_constituency_id) DO UPDATE SET status = 'approved' RETURNING id`, [p.user, pacId])).rows[0].id;
    await core.query('INSERT INTO membership_booths (membership_id, part_no) VALUES ($1, $2) ON CONFLICT DO NOTHING', [p.ms, p.booth]);
    await core.query(`INSERT INTO push_tokens (user_id, token, platform) VALUES ($1, $2, 'android') ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id`, [p.user, `ExponentPushToken[task-${i}]`]);
  }
  setPushSender(async (msgs) => { sent.push(...msgs); });
});

afterAll(async () => {
  setPushSender(null);
  const users = people.map((p) => p.user);
  if (driveId) await st.query('DELETE FROM drives WHERE id = $1', [driveId]);
  await core.query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [users]);
  await core.query('DELETE FROM push_tokens WHERE user_id = ANY($1::uuid[])', [users]);
  await core.query('DELETE FROM memberships WHERE user_id = ANY($1::uuid[])', [users]);
  await core.query('DELETE FROM sessions WHERE user_id = ANY($1::uuid[])', [users]);
  await core.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [users]);
  await st.end();
  await core.end();
  await app.close();
  await closeAll();
});

describe('T1 a new task reaches the volunteers who should do it', () => {
  it('TC-TN-1 booth-113 volunteer gets the in-app notice and a push; the booth-101 volunteer does not', async () => {
    const today = istToday();
    const r = await adm.post(`/v1/m/${mid}/drives`, { kind: 'other', customName: 'TN test task', startsOn: today, endsOn: today, scope: 'booths', booths: [113] }); // spec drive-places D3: sample data already runs a Women task; an own "Other" task (women only) avoids the duplicate rule
    expect(r.statusCode).toBe(200);
    driveId = r.json().id;
    const got = (await core.query<{ user_id: string; url: string | null }>(
      `SELECT user_id, url FROM notifications WHERE user_id = ANY($1::uuid[]) AND type = 'task_new'`, [people.map((p) => p.user)])).rows;
    expect(got.map((g) => g.user_id)).toEqual([people[0].user]);
    expect(got[0].url).toBe('/tasks');
    expect(sent.map((m) => m.to)).toEqual(['ExponentPushToken[task-0]']);
    expect(sent[0].data.url).toBe('/tasks');
  });

  it('TC-TN-2 the volunteer sees it on their Tasks list at once', async () => {
    const v = call((await login(people[0].mobile)).token);
    const vmid = await membership((await login(people[0].mobile)).token, (m) => m.role === 'volunteer' && m.acNo === 66);
    const tasks = (await v.get(`/v1/m/${vmid}/tasks`)).json();
    expect(tasks.some((x: { id: string }) => x.id === driveId)).toBe(true);
  });
});

describe('Z1 India time on the server', () => {
  it('TC-IST-1 database connections use Asia/Kolkata', async () => {
    expect((await corePool.query<{ tz: string }>(`SELECT current_setting('TimeZone') AS tz`)).rows[0].tz).toBe('Asia/Kolkata');
    const pb = await statePool('PB');
    expect((await pb.query<{ tz: string }>(`SELECT current_setting('TimeZone') AS tz`)).rows[0].tz).toBe('Asia/Kolkata');
  });

  it('TC-IST-2 "today" switches at midnight IST, not 05:30', () => {
    expect(istToday(Date.parse('2026-12-04T18:29:00Z'))).toBe('2026-12-04'); // 23:59 IST
    expect(istToday(Date.parse('2026-12-04T18:31:00Z'))).toBe('2026-12-05'); // 00:01 IST
  });
});
