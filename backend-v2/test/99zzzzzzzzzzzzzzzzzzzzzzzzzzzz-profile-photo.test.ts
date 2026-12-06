/** TC-PP-1 … TC-PP-8 (docs/test-cases/profile-photo.md): a person's own profile photo. */
import { existsSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { eraseDueAccounts } from '../src/lib/account.js';
import { UPLOAD_DIR } from '../src/lib/images.js';
import { app, call, login, start } from './helpers.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

function multipart(buf: Buffer, filename: string, type: string) {
  const boundary = '----elvote' + Math.random().toString(16).slice(2);
  const head = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${type}\r\n\r\n`);
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return { payload: Buffer.concat([head, buf, tail]), headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } };
}
const upload = (token: string | null, buf = PNG, filename = 'me.png', type = 'image/png') => {
  const m = multipart(buf, filename, type);
  return app.inject({ method: 'POST', url: '/v1/me/photo', payload: m.payload, headers: { ...m.headers, ...(token ? { authorization: `Bearer ${token}` } : {}) } });
};
const fileOf = (url: string) => path.join(UPLOAD_DIR, url.replace('/files/', ''));
const photoOf = async (token: string) => (await call(token).get('/v1/me')).json().user.photoUrl as string | null;

let core: pg.Client;
let vol: string;
let adminTok: string;

beforeAll(async () => {
  await start();
  core = new pg.Client({ connectionString: superUrl('t_elvote_core') });
  await core.connect();
  vol = (await login('9000000003')).token;
  adminTok = (await login('9000000002')).token;
});
afterAll(async () => {
  await core.query(`UPDATE users SET photo_url = NULL WHERE mobile IN ('9000000002', '9000000003')`);
  await core.end();
  await app.close();
  await closeAll();
});

describe('profile photo', () => {
  it('TC-PP-1 a volunteer sets their own photo; /v1/me returns it; file is served', async () => {
    expect(await photoOf(vol)).toBeNull();
    const r = await upload(vol);
    expect(r.statusCode).toBe(200);
    const url = r.json().url as string;
    expect(url).toMatch(/^\/files\/[a-f0-9]{32}\.png$/);
    expect(existsSync(fileOf(url))).toBe(true);
    expect(await photoOf(vol)).toBe(url);
    expect((await app.inject({ method: 'GET', url })).statusCode).toBe(200);
  });

  it('TC-PP-2 refuses non-images, big files and a missing file; photo unchanged', async () => {
    const before = await photoOf(vol);
    expect((await upload(vol, Buffer.from('hello'), 'x.png')).json().error).toBe('not_image');
    const big = Buffer.concat([PNG, Buffer.alloc(2.5 * 1024 * 1024)]);
    expect((await upload(vol, big)).json().error).toBe('file_too_big');
    const empty = await app.inject({ method: 'POST', url: '/v1/me/photo', payload: {}, headers: { authorization: `Bearer ${vol}` } });
    expect(empty.statusCode).toBeGreaterThanOrEqual(400);
    expect(await photoOf(vol)).toBe(before);
  });

  it('TC-PP-3 a new photo replaces the old one and the old file is deleted', async () => {
    const old = (await photoOf(vol))!;
    const r = await upload(vol);
    const url = r.json().url as string;
    expect(url).not.toBe(old);
    expect(await photoOf(vol)).toBe(url);
    expect(existsSync(fileOf(old))).toBe(false);
  });

  it('TC-PP-5 the photo is returned only to its owner', async () => {
    const mine = await photoOf(vol);
    const a = (await call(adminTok).get('/v1/me')).json();
    expect(a.user.photoUrl ?? null).not.toBe(mine);
    expect(JSON.stringify(a)).not.toContain(mine!);
  });

  it('TC-PP-4 / TC-PP-8 remove deletes the file; set and remove are audited', async () => {
    const url = (await photoOf(vol))!;
    const r = await call(vol).del('/v1/me/photo');
    expect(r.statusCode).toBe(200);
    expect(await photoOf(vol)).toBeNull();
    expect(existsSync(fileOf(url))).toBe(false);
    const acts = (await core.query(`SELECT action FROM audit_log a JOIN users u ON u.id = a.actor_user_id WHERE u.mobile = '9000000003' AND action LIKE 'profile.photo%'`)).rows.map((x) => x.action);
    expect(acts).toContain('profile.photo_set');
    expect(acts).toContain('profile.photo_remove');
  });

  it('TC-PP-6 needs a signed-in user', async () => {
    expect((await upload(null)).statusCode).toBe(401);
    expect((await app.inject({ method: 'DELETE', url: '/v1/me/photo' })).statusCode).toBe(401);
  });

  it('TC-PP-7 account erasure clears the photo and deletes the file', async () => {
    const s = await login('9888800071');
    const url = (await upload(s.token)).json().url as string;
    expect(existsSync(fileOf(url))).toBe(true);
    const id = (await core.query(`SELECT id FROM users WHERE mobile = '9888800071'`)).rows[0].id;
    await core.query(`UPDATE users SET deletion_requested_at = now(), deletion_due_at = now() - interval '1 minute' WHERE id = $1`, [id]);
    expect(await eraseDueAccounts()).toBeGreaterThanOrEqual(1);
    expect((await core.query('SELECT photo_url FROM users WHERE id = $1', [id])).rows[0].photo_url).toBeNull();
    expect(existsSync(fileOf(url))).toBe(false);
  });
});
