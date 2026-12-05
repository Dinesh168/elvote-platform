/** TC-MD-1 (docs/test-cases/message-one-page.md): a team message goes to every phone of the chosen volunteers, and the admin sees how many. */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { setPushSender, type PushMessage } from '../src/lib/push.js';
import { app, call, login, membership, start } from './helpers.js';

let core: pg.Client;
let adm: ReturnType<typeof call>;
let mid: string;
let pacId: string;
const people: { mobile: string; user: string; ms: string; token?: string }[] = [
  { mobile: '9000000081', user: '', ms: '', token: 'ExponentPushToken[delivery-test-1]' },
  { mobile: '9000000082', user: '', ms: '' },
];
const sent: PushMessage[] = [];

beforeAll(async () => {
  await start();
  core = new pg.Client({ connectionString: superUrl('t_elvote_core') });
  await core.connect();
  const a = (await login('9000000002')).token;
  adm = call(a);
  mid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  pacId = (await core.query<{ party_constituency_id: string }>('SELECT party_constituency_id FROM memberships WHERE id = $1', [mid])).rows[0].party_constituency_id;
  for (const [i, p] of people.entries()) {
    p.user = (await core.query<{ id: string }>(
      `INSERT INTO users (mobile, name) VALUES ($1, $2) ON CONFLICT (mobile) DO UPDATE SET name = EXCLUDED.name RETURNING id`, [p.mobile, `Delivery ${i + 1}`])).rows[0].id;
    p.ms = (await core.query<{ id: string }>(
      `INSERT INTO memberships (user_id, party_constituency_id, role, status) VALUES ($1, $2, 'volunteer', 'approved')
       ON CONFLICT (user_id, party_constituency_id) DO UPDATE SET status = 'approved' RETURNING id`, [p.user, pacId])).rows[0].id;
    await core.query('INSERT INTO membership_booths (membership_id, part_no) VALUES ($1, 113) ON CONFLICT DO NOTHING', [p.ms]);
    if (p.token) await core.query(`INSERT INTO push_tokens (user_id, token, platform) VALUES ($1, $2, 'android') ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id`, [p.user, p.token]);
  }
  await core.query('DELETE FROM reminders_sent WHERE party_constituency_id = $1', [pacId]);
  await core.query('DELETE FROM team_messages WHERE party_constituency_id = $1', [pacId]);
  setPushSender(async (msgs) => { sent.push(...msgs); });
});

afterAll(async () => {
  setPushSender(null);
  const users = people.map((p) => p.user);
  await core.query('DELETE FROM reminders_sent WHERE party_constituency_id = $1', [pacId]);
  await core.query('DELETE FROM team_messages WHERE party_constituency_id = $1', [pacId]);
  await core.query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [users]);
  await core.query('DELETE FROM push_tokens WHERE user_id = ANY($1::uuid[])', [users]);
  await core.query('DELETE FROM memberships WHERE user_id = ANY($1::uuid[])', [users]);
  await core.query('DELETE FROM sessions WHERE user_id = ANY($1::uuid[])', [users]);
  await core.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [users]);
  await core.end();
  await app.close();
  await closeAll();
});

describe('R2 / R4 phone notification + in-app notice, with delivery counts', () => {
  it('TC-MD-1 both get the in-app notice; only the registered phone gets a push; counts say so', async () => {
    const r = await adm.post(`/v1/m/${mid}/team/message`, { audience: { kind: 'people', ids: people.map((p) => p.ms) }, template: 'thanks' });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ sent: 2, phones: 1, appOnly: 1 });
    const notices = (await core.query<{ user_id: string }>(`SELECT user_id FROM notifications WHERE user_id = ANY($1::uuid[]) AND type = 'team_message'`, [people.map((p) => p.user)])).rows;
    expect(new Set(notices.map((n) => n.user_id))).toEqual(new Set(people.map((p) => p.user)));
    expect(sent.map((m) => m.to)).toEqual([people[0].token]);
  });
});
