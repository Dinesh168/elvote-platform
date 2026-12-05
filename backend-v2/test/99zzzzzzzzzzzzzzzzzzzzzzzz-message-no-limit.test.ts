/** TC-ML-1..5 (docs/test-cases/message-no-limit.md): no daily cap, no 12-hour skip, a 1-minute double-tap guard. */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { app, call, login, membership, start } from './helpers.js';

let core: pg.Client;
let adm: ReturnType<typeof call>;
let mid: string;
let volMs: string;
let volUser: string;
let pacId: string;

const send = (body: unknown) => adm.post(`/v1/m/${mid}/team/message`, body);
const fresh = async () => {
  await core.query('DELETE FROM reminders_sent WHERE party_constituency_id = $1', [pacId]);
  await core.query('DELETE FROM team_messages WHERE party_constituency_id = $1', [pacId]);
};
const notes = async () => (await core.query<{ body: string }>('SELECT body FROM notifications WHERE user_id = $1 ORDER BY created_at', [volUser])).rows.map((x) => x.body);

beforeAll(async () => {
  await start();
  core = new pg.Client({ connectionString: superUrl('t_elvote_core') });
  await core.connect();
  const a = (await login('9000000002')).token;
  const v = (await login('9000000003')).token;
  adm = call(a);
  mid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  volMs = await membership(v, (m) => m.role === 'volunteer' && m.acNo === 66);
  const r = (await core.query<{ user_id: string; party_constituency_id: string }>('SELECT user_id, party_constituency_id FROM memberships WHERE id = $1', [volMs])).rows[0];
  volUser = r.user_id;
  pacId = r.party_constituency_id;
  await core.query('DELETE FROM notifications WHERE user_id = $1', [volUser]);
  await fresh();
});

afterAll(async () => {
  await fresh();
  await core.query('DELETE FROM notifications WHERE user_id = $1', [volUser]);
  await core.end();
  await app.close();
  await closeAll();
});

describe('R1 no daily cap', () => {
  it('TC-ML-1 an 11th message today is sent', async () => {
    await fresh();
    await core.query(
      `INSERT INTO team_messages (party_constituency_id, sent_by, audience_kind, template, recipients)
       SELECT $1, $2, 'all', 'thanks', 1 FROM generate_series(1, 10)`, [pacId, volUser]);
    const r = await send({ audience: { kind: 'people', ids: [volMs] }, text: 'Eleventh today' });
    expect(r.statusCode).toBe(200);
    expect(r.json().sent).toBe(1);
    expect(r.json().left).toBeUndefined();
  });
});

describe('R2 no 12-hour skip', () => {
  it('TC-ML-2 a volunteer messaged a moment ago gets the next message too', async () => {
    await fresh();
    expect((await send({ audience: { kind: 'people', ids: [volMs] }, text: 'First note' })).statusCode).toBe(200);
    const p = (await send({ audience: { kind: 'people', ids: [volMs] }, template: 'thanks', preview: true })).json();
    expect(p).toMatchObject({ count: 1, skipped: 0 });
    const r = await send({ audience: { kind: 'people', ids: [volMs] }, text: 'Second note' });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ sent: 1, skipped: [] });
    expect(await notes()).toEqual(expect.arrayContaining(['First note', 'Second note']));
  });
});

describe('Decision 2 double-tap guard', () => {
  it('TC-ML-3 the same message to the same people within a minute is refused; another message goes', async () => {
    await fresh();
    const body = { audience: { kind: 'people', ids: [volMs] }, text: 'Tap twice' };
    expect((await send(body)).statusCode).toBe(200);
    const again = await send(body);
    expect(again.statusCode).toBe(409);
    expect(again.json().error).toBe('already_sent');
    expect((await send({ ...body, text: 'Something else' })).statusCode).toBe(200);
  });
});

describe('R3 remind has no 12-hour wait', () => {
  it('TC-ML-4 two reminders in a row go; the same one at once is refused', async () => {
    await fresh();
    const a = await adm.post(`/v1/m/${mid}/remind`, { userIds: [volUser], template: 'booth_needs_you' });
    expect(a.statusCode).toBe(200);
    expect(a.json().sent).toBe(1);
    const b = await adm.post(`/v1/m/${mid}/remind`, { userIds: [volUser], template: 'days_left' });
    expect(b.statusCode).toBe(200);
    expect(b.json().sent).toBe(1);
    const c = await adm.post(`/v1/m/${mid}/remind`, { userIds: [volUser], template: 'days_left' });
    expect(c.statusCode).toBe(409);
    expect(c.json().error).toBe('already_sent');
  });
});

describe('Decision 3 delivery counts stay', () => {
  it('TC-ML-5 phones + app only = sent', async () => {
    await fresh();
    const r = (await send({ audience: { kind: 'people', ids: [volMs] }, template: 'thanks' })).json();
    expect(r.phones + r.appOnly).toBe(r.sent);
  });
});
