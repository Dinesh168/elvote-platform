/** TC-MV-5..7 (docs/test-cases/message-volunteers.md). */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { app, call, login, membership, start } from './helpers.js';

let core: pg.Client;
let adm: ReturnType<typeof call>;
let vol: ReturnType<typeof call>;
let mid: string;
let volMs: string;
let volUser: string;
let pacId: string;
let tmpUser: string;
let tmpMs: string;

const send = (body: unknown) => adm.post(`/v1/m/${mid}/team/message`, body);
const list = async () => (await vol.get('/v1/notifications')).json();
const fresh = async () => {
  await core.query('DELETE FROM reminders_sent WHERE party_constituency_id = $1', [pacId]);
  await core.query('DELETE FROM team_messages WHERE party_constituency_id = $1', [pacId]);
};

beforeAll(async () => {
  await start();
  core = new pg.Client({ connectionString: superUrl('t_elvote_core') });
  await core.connect();
  const a = (await login('9000000002')).token;
  const v = (await login('9000000003')).token;
  adm = call(a);
  vol = call(v);
  mid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  volMs = await membership(v, (m) => m.role === 'volunteer' && m.acNo === 66);
  const r = (await core.query<{ user_id: string; party_constituency_id: string }>('SELECT user_id, party_constituency_id FROM memberships WHERE id = $1', [volMs])).rows[0];
  volUser = r.user_id;
  pacId = r.party_constituency_id;
  tmpUser = (await core.query<{ id: string }>(
    `INSERT INTO users (mobile, name) VALUES ('9000000097', 'Temp Volunteer') ON CONFLICT (mobile) DO UPDATE SET name = EXCLUDED.name RETURNING id`)).rows[0].id;
  tmpMs = (await core.query<{ id: string }>(
    `INSERT INTO memberships (user_id, party_constituency_id, role, status) VALUES ($1, $2, 'volunteer', 'approved')
     ON CONFLICT (user_id, party_constituency_id) DO UPDATE SET status = 'approved' RETURNING id`, [tmpUser, pacId])).rows[0].id;
  await core.query(`INSERT INTO membership_booths (membership_id, part_no) VALUES ($1, 113) ON CONFLICT DO NOTHING`, [tmpMs]);
  await core.query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [[volUser, tmpUser]]);
  await core.query(`UPDATE users SET lang = 'pa' WHERE id = $1`, [volUser]);
  await fresh();
});

afterAll(async () => {
  await fresh();
  await core.query(`UPDATE users SET lang = 'en' WHERE id = $1`, [volUser]);
  await core.query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [[volUser, tmpUser]]);
  await core.query('DELETE FROM memberships WHERE id = $1', [tmpMs]);
  await core.query('DELETE FROM users WHERE id = $1', [tmpUser]);
  await core.end();
  await app.close();
  await closeAll();
});

describe('M4 quiet-volunteer messages on the one page', () => {
  it('TC-MV-5 booth_needs_you and call_me reach the volunteer in their language; call_me names the admin', async () => {
    const r = await send({ audience: { kind: 'people', ids: [volMs] }, template: 'booth_needs_you' });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ sent: 1, skipped: [] });
    expect((await list()).items[0].body).toContain('ਬੂਥ');
    await fresh();
    expect((await send({ audience: { kind: 'people', ids: [volMs] }, template: 'call_me' })).statusCode).toBe(200);
    const admin = (await core.query<{ name: string }>(`SELECT name FROM users WHERE mobile = '9000000002'`)).rows[0].name;
    expect((await list()).items[0].body).toContain(admin);
  });
});

describe('M6 one message per volunteer per 12 hours', () => {
  it('TC-MV-6 the same volunteer again within 12 h is refused; preview says skipped', async () => {
    await fresh();
    expect((await send({ audience: { kind: 'people', ids: [volMs] }, template: 'thanks' })).statusCode).toBe(200);
    const p = (await send({ audience: { kind: 'people', ids: [volMs] }, template: 'thanks', preview: true })).json();
    expect(p).toMatchObject({ count: 0, skipped: 1 });
    const r = await send({ audience: { kind: 'people', ids: [volMs] }, template: 'thanks' });
    expect(r.statusCode).toBe(429);
    expect(r.json().error).toBe('remind_limit');
  });

  it('TC-MV-7 with one of two messaged recently, the other gets it and the first is listed as skipped', async () => {
    await fresh();
    expect((await send({ audience: { kind: 'people', ids: [volMs] }, text: 'First' })).statusCode).toBe(200);
    const r = await send({ audience: { kind: 'people', ids: [volMs, tmpMs] }, text: 'Second' });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ sent: 1, count: 1 });
    expect(r.json().skipped).toHaveLength(1);
    const tmpNotes = await core.query<{ body: string }>('SELECT body FROM notifications WHERE user_id = $1', [tmpUser]);
    expect(tmpNotes.rows.map((x) => x.body)).toContain('Second');
  });
});
