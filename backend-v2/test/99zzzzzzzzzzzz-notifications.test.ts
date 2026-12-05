/** TC-NT / TC-TM (docs/test-cases/notifications.md). */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { purgeOldNotifications } from '../src/lib/notify.js';
import { areaCols } from '../src/lib/places.js';
import { setPushSender, type PushMessage } from '../src/lib/push.js';
import { app, call, login, membership, start } from './helpers.js';

let core: pg.Client;
let st: pg.Client;
let adm: ReturnType<typeof call>;
let vol: ReturnType<typeof call>;
let other: ReturnType<typeof call>;
let mid: string;
let volUser: string;
let volMs: string;
let partyId: string;
let pacId: string;
let zoneId: string;
let oldBlock: string | null;
const TOKEN = 'ExponentPushToken[notice-test]';
const pushed: PushMessage[] = [];

const list = async (c: ReturnType<typeof call>) => (await c.get('/v1/notifications')).json();
const waitFor = async (fn: () => Promise<boolean>) => {
  for (let i = 0; i < 40; i++) {
    if (await fn()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('timed out');
};
// spec message-volunteers M6: one message per volunteer per 12 h, so each send here starts from a clean slate.
const send = async (body: unknown) => {
  await core.query('DELETE FROM reminders_sent WHERE party_constituency_id = $1', [pacId]);
  return adm.post(`/v1/m/${mid}/team/message`, body);
};
const preview = async (audience: unknown) => {
  const r = await send({ audience, template: 'thanks', preview: true });
  expect(r.statusCode).toBe(200);
  return r.json().count as number;
};

beforeAll(async () => {
  await start();
  core = new pg.Client({ connectionString: superUrl('t_elvote_core') });
  st = new pg.Client({ connectionString: superUrl('t_elvote_pb') });
  await core.connect();
  await st.connect();
  const a = (await login('9000000002')).token;
  const v = (await login('9000000003')).token;
  const o = (await login('9000000004')).token;
  adm = call(a);
  vol = call(v);
  other = call(o);
  mid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  volMs = await membership(v, (m) => m.role === 'volunteer' && m.acNo === 66);
  const r = (await core.query<{ user_id: string; party_constituency_id: string; party_id: string }>(
    `SELECT ms.user_id, ms.party_constituency_id, pc.party_id FROM memberships ms
       JOIN party_constituencies pc ON pc.id = ms.party_constituency_id WHERE ms.id = $1`, [volMs])).rows[0];
  volUser = r.user_id;
  pacId = r.party_constituency_id;
  partyId = r.party_id;
  await core.query('DELETE FROM notifications WHERE user_id = $1', [volUser]);
  await core.query('DELETE FROM team_messages WHERE party_constituency_id = $1', [pacId]);
  await core.query('DELETE FROM reminders_sent WHERE user_id = $1', [volUser]);
  zoneId = (await st.query<{ id: string }>(
    `INSERT INTO zones (party_id, ac_no, number, name) VALUES ($1, 66, 98, 'Notice test zone') RETURNING id`, [partyId])).rows[0].id;
  await st.query(
    `INSERT INTO zone_booths (party_id, booth_id, zone_id) SELECT $1, id, $2 FROM booths WHERE ac_no = 66 AND part_no = 112
     ON CONFLICT (party_id, booth_id) DO UPDATE SET zone_id = EXCLUDED.zone_id`, [partyId, zoneId]);
  oldBlock = (await st.query<{ block: string | null }>('SELECT block FROM booths WHERE ac_no = 66 AND part_no = 112')).rows[0].block;
  await st.query(`UPDATE booths SET block = 'Notice Block' WHERE ac_no = 66 AND part_no = 112`);
  setPushSender(async (m) => {
    pushed.push(...m);
  });
  await core.query(`INSERT INTO push_tokens (token, user_id, platform) VALUES ($1, $2, 'android') ON CONFLICT (token) DO NOTHING`, [TOKEN, volUser]);
});

afterAll(async () => {
  setPushSender(null);
  await core.query('DELETE FROM push_tokens WHERE token = $1', [TOKEN]);
  await core.query('DELETE FROM notifications WHERE user_id = $1', [volUser]);
  await core.query('DELETE FROM team_messages WHERE party_constituency_id = $1', [pacId]);
  await core.query(`UPDATE users SET lang = 'en' WHERE id = $1`, [volUser]);
  await core.query('UPDATE memberships SET paused = false, paused_by = NULL WHERE id = $1', [volMs]);
  await st.query('UPDATE booths SET block = $1 WHERE ac_no = 66 AND part_no = 112', [oldBlock]);
  await st.query('DELETE FROM zones WHERE id = $1', [zoneId]);
  await core.end();
  await st.end();
  await app.close();
  await closeAll();
});

describe('N3 team message audience', () => {
  it('TC-TM-1 preview counts approved, unpaused volunteers in each kind of audience; nothing is sent', async () => {
    const all = await preview({ kind: 'all', ids: [] });
    const booth = await preview({ kind: 'booths', ids: ['112'] });
    expect(booth).toBeGreaterThanOrEqual(1);
    expect(all).toBeGreaterThanOrEqual(booth);
    expect(await preview({ kind: 'zones', ids: [zoneId] })).toBe(booth);
    expect(await preview({ kind: 'blocks', ids: ['Notice Block'] })).toBe(booth);
    const cols = await areaCols(st as unknown as pg.Pool, 66);
    const area = (await st.query<{ a: string | null }>(`SELECT ${cols.en} AS a FROM booths WHERE ac_no = 66 AND part_no = 112`)).rows[0].a;
    if (area) expect(await preview({ kind: 'areas', ids: [area] })).toBeGreaterThanOrEqual(booth);
    expect(await preview({ kind: 'people', ids: [volMs] })).toBe(1);
    expect((await list(vol)).items).toHaveLength(0);
  });

  it('TC-TM-5 a paused volunteer is left out', async () => {
    expect(await preview({ kind: 'people', ids: [volMs] })).toBe(1);
    await core.query(`UPDATE memberships SET paused = true, paused_by = 'admin' WHERE id = $1`, [volMs]);
    expect(await preview({ kind: 'people', ids: [volMs] })).toBe(0);
    await core.query('UPDATE memberships SET paused = false, paused_by = NULL WHERE id = $1', [volMs]);
  });

  it('TC-TM-7 nobody in the audience: count 0, sending refused', async () => {
    expect(await preview({ kind: 'booths', ids: ['999'] })).toBe(0);
    const r = await send({ audience: { kind: 'booths', ids: ['999'] }, template: 'thanks' });
    expect(r.statusCode).toBe(422);
    expect(r.json().error).toBe('no_recipients');
  });
});

describe('N3 send', () => {
  it('TC-TM-2 a ready-made message reaches the volunteer by push and in the app, in their language, and is audited', async () => {
    await core.query(`UPDATE users SET lang = 'hi' WHERE id = $1`, [volUser]);
    pushed.length = 0;
    const r = await send({ audience: { kind: 'booths', ids: ['112'] }, template: 'meet_voters' });
    expect(r.statusCode).toBe(200);
    expect(r.json().sent).toBeGreaterThanOrEqual(1);
    const mine = pushed.find((p) => p.to === TOKEN);
    expect(mine?.body).toContain('मतदाताओं');
    const l = await list(vol);
    expect(l.unread).toBe(1);
    expect(l.items[0]).toMatchObject({ type: 'team_message', read: false });
    expect(l.items[0].body).toContain('मतदाताओं');
    const a = await core.query(`SELECT details FROM audit_log WHERE action = 'team.message' AND party_id = $1 ORDER BY at DESC LIMIT 1`, [partyId]);
    expect(a.rows[0].details).toMatchObject({ kind: 'booths', template: 'meet_voters' });
    expect(a.rows[0].details.text).toBeUndefined();
  });

  it('TC-TM-2b own text is sent exactly as written', async () => {
    const text = 'Kal subah 9 baje booth 112 par milenge, sab aana!';
    const r = await send({ audience: { kind: 'people', ids: [volMs] }, text });
    expect(r.statusCode).toBe(200);
    expect((await list(vol)).items[0].body).toBe(text);
  });

  it('TC-TM-3 bad message bodies are refused', async () => {
    const a = { kind: 'all', ids: [] };
    expect((await send({ audience: a, text: 'x'.repeat(301) })).statusCode).toBe(422);
    expect((await send({ audience: a, text: '   ' })).statusCode).toBe(422);
    expect((await send({ audience: a })).statusCode).toBe(422);
    expect((await send({ audience: a, text: 'hi', template: 'thanks' })).statusCode).toBe(422);
  });

  it('TC-TM-4 a volunteer cannot send', async () => {
    const r = await vol.post(`/v1/m/${volMs}/team/message`, { audience: { kind: 'all', ids: [] }, template: 'thanks' });
    expect(r.statusCode).toBe(403);
  });

  // spec message-no-limit R1 (owner 2026-12-06): no daily cap any more.
  it('TC-TM-6 an 11th message in a day is sent', async () => {
    await core.query(
      `INSERT INTO team_messages (party_constituency_id, sent_by, audience_kind, template, recipients)
       SELECT $1, $2, 'all', 'thanks', 1 FROM generate_series(1, 10)`, [pacId, volUser]);
    const r = await send({ audience: { kind: 'all', ids: [] }, template: 'thanks' });
    expect(r.statusCode).toBe(200);
    await core.query('DELETE FROM team_messages WHERE party_constituency_id = $1', [pacId]);
  });
});

describe('N1 stored notifications', () => {
  it('TC-NT-6 "Send alert" reminders are stored too', async () => {
    await core.query('DELETE FROM notifications WHERE user_id = $1', [volUser]);
    await core.query(`UPDATE users SET lang = 'en' WHERE id = $1`, [volUser]);
    const r = await adm.post(`/v1/m/${mid}/remind`, { userIds: [volUser], template: 'days_left' });
    expect(r.statusCode).toBe(200);
    await waitFor(async () => (await list(vol)).items.length === 1);
    expect((await list(vol)).items[0]).toMatchObject({ type: 'remind_days', title: expect.stringContaining('Few days left') });
  });

  it('TC-NT-2 stored even without a phone registered', async () => {
    await core.query('DELETE FROM push_tokens WHERE token = $1', [TOKEN]);
    await send({ audience: { kind: 'people', ids: [volMs] }, template: 'thanks' });
    expect((await list(vol)).items).toHaveLength(2);
  });

  it('TC-NT-3 nobody else sees or changes them', async () => {
    const o = await list(other);
    expect(o.items.every((x: { userId?: string }) => x.userId === undefined)).toBe(true);
    const ids = (await list(vol)).items.map((x: { id: string }) => x.id);
    expect(o.items.some((x: { id: string }) => ids.includes(x.id))).toBe(false);
    await other.post('/v1/notifications/read', { ids });
    expect((await list(vol)).unread).toBe(2);
  });

  it('TC-NT-4 mark some read, then all; unread count follows', async () => {
    const l = await list(vol);
    expect((await vol.get('/v1/notifications/unread')).json().unread).toBe(2);
    await vol.post('/v1/notifications/read', { ids: [l.items[0].id] });
    expect((await list(vol)).unread).toBe(1);
    await vol.post('/v1/notifications/read', {});
    const after = await list(vol);
    expect(after.unread).toBe(0);
    expect(after.items.every((x: { read: boolean }) => x.read)).toBe(true);
  });

  it('TC-NT-1 paging: newest first, before= gives older ones', async () => {
    const l = await list(vol);
    const page = (await vol.get('/v1/notifications?limit=1')).json();
    expect(page.items[0].id).toBe(l.items[0].id);
    const older = (await vol.get(`/v1/notifications?limit=1&before=${encodeURIComponent(page.items[0].createdAt)}`)).json();
    expect(older.items[0].id).toBe(l.items[1].id);
  });

  it('TC-NT-5 notices older than 90 days are deleted', async () => {
    const ids = (await list(vol)).items.map((x: { id: string }) => x.id);
    await core.query(`UPDATE notifications SET created_at = now() - interval '91 days' WHERE id = $1`, [ids[0]]);
    expect(await purgeOldNotifications()).toBeGreaterThanOrEqual(1);
    const left = (await list(vol)).items.map((x: { id: string }) => x.id);
    expect(left).not.toContain(ids[0]);
    expect(left).toContain(ids[1]);
  });
});
