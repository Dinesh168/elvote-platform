/** TC-LP-1 … TC-LP-4 (docs/test-cases/leader-photo.md): team leader (candidate) photo, set by any team admin. */
import { existsSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { UPLOAD_DIR } from '../src/routes/customers.js';
import { app, call, login, membership, start } from './helpers.js';

// 1×1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

function multipart(buf: Buffer, filename: string, type: string) {
  const boundary = '----elvote' + Math.random().toString(16).slice(2);
  const head = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${type}\r\n\r\n`);
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return { payload: Buffer.concat([head, buf, tail]), headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } };
}
async function upload(token: string, url: string, buf = PNG, filename = 'banner.png', type = 'image/png') {
  const m = multipart(buf, filename, type);
  return app.inject({ method: 'POST', url, payload: m.payload, headers: { ...m.headers, authorization: `Bearer ${token}` } });
}

let core: pg.Client;
let adminTok: string;
let mid: string;
let partyAcId: string;

beforeAll(async () => {
  await start();
  core = new pg.Client({ connectionString: superUrl('t_elvote_core') });
  await core.connect();
  adminTok = (await login('9000000002')).token;
  mid = await membership(adminTok, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  const me = (await call(adminTok).get('/v1/me')).json();
  partyAcId = me.memberships.find((m: { id: string }) => m.id === mid).partyAcId;
});
let before: string | null = null;
afterAll(async () => {
  await core.query('UPDATE party_constituencies SET candidate_photo_url = $2 WHERE id = $1', [partyAcId, before]);
  await core.end();
  await app.close();
  await closeAll();
});

const look = async (tok: string) => (await call(tok).get('/v1/me')).json().memberships.find((m: { partyAcId: string }) => m.partyAcId === partyAcId).look;

describe('leader photo (LP2)', () => {
  it('TC-LP-1 admin sets the team photo; volunteers see it; audited', async () => {
    before = (await core.query<{ u: string | null }>('SELECT candidate_photo_url u FROM party_constituencies WHERE id = $1', [partyAcId])).rows[0].u;
    const r = await upload(adminTok, `/v1/m/${mid}/leader-photo`, PNG, 'leader.png');
    expect(r.statusCode).toBe(200);
    const url = r.json().url as string;
    expect(url).toMatch(/^\/files\/[a-f0-9]{32}\.png$/);
    expect(existsSync(path.join(UPLOAD_DIR, url.replace('/files/', '')))).toBe(true);
    expect((await look((await login('9000000003')).token)).candidatePhotoUrl).toBe(url);
    expect((await look(adminTok)).candidatePhotoUrl).toBe(url);
    const a = await core.query(`SELECT 1 FROM audit_log WHERE action = 'customer.leader_photo_set' AND entity_id = $1`, [partyAcId]);
    expect(a.rowCount).toBeGreaterThan(0);
  });

  it('TC-LP-2 refuses non-images, files over 1 MB, volunteers and other teams; photo unchanged', async () => {
    const was = (await look(adminTok)).candidatePhotoUrl;
    expect((await upload(adminTok, `/v1/m/${mid}/leader-photo`, Buffer.from('hello'), 'x.png')).json().error).toBe('not_image');
    const big = Buffer.concat([PNG, Buffer.alloc(1024 * 1024 + 10)]);
    expect((await upload(adminTok, `/v1/m/${mid}/leader-photo`, big)).json().error).toBe('file_too_big');
    const volTok = (await login('9000000003')).token;
    const volMid = await membership(volTok, (m) => m.role === 'volunteer');
    expect((await upload(volTok, `/v1/m/${volMid}/leader-photo`)).statusCode).toBe(403);
    expect((await call(volTok).del(`/v1/m/${volMid}/leader-photo`)).statusCode).toBe(403);
    const otherTok = (await login('9000000004')).token; // party 2 admin
    expect((await upload(otherTok, `/v1/m/${mid}/leader-photo`)).statusCode).toBe(403);
    expect((await call(otherTok).del(`/v1/m/${mid}/leader-photo`)).statusCode).toBe(403);
    expect((await look(adminTok)).candidatePhotoUrl).toBe(was);
  });

  it('TC-LP-3 admin removes the team photo; audited', async () => {
    const r = await call(adminTok).del(`/v1/m/${mid}/leader-photo`);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ ok: true });
    expect((await look(adminTok)).candidatePhotoUrl).toBeNull();
    const a = await core.query(`SELECT 1 FROM audit_log WHERE action = 'customer.leader_photo_remove' AND entity_id = $1`, [partyAcId]);
    expect(a.rowCount).toBeGreaterThan(0);
  });

  it('TC-LP-4 super-admin team page upload (kind=photo) still sets the same photo', async () => {
    const supTok = (await login('9000000001')).token;
    const r = await upload(supTok, `/v1/admin/customers/${partyAcId}/upload?kind=photo`);
    expect(r.statusCode).toBe(200);
    expect((await call(supTok).get(`/v1/admin/customers/${partyAcId}`)).json().candidatePhotoUrl).toBe(r.json().url);
    expect((await look(adminTok)).candidatePhotoUrl).toBe(r.json().url);
  });
});
