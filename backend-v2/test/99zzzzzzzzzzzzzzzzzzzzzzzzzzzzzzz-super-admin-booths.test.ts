/** TC-SB-1 … TC-SB-6 (docs/test-cases/super-admin-booths.md): super-admin manages a volunteer's booths. */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { app, call, login, membership, start } from './helpers.js';

type Member = { membershipId: string; name: string; mobile: string | null; role: string; booths: number[]; unsent?: number | null; lastSyncAt?: string | null };

let core: pg.Client;
let sup: ReturnType<typeof call>;
let team: string;
const ALL = Array.from({ length: 25 }, (_, i) => 101 + i); // AC 66 has booths 101–125
const SIXTY = Array.from({ length: 60 }, (_, i) => 101 + i); // 126–160 do not exist
const members = async () => (await sup.get(`/v1/admin/customers/${team}/members`)).json() as Member[];

beforeAll(async () => {
  await start();
  core = new pg.Client({ connectionString: superUrl('t_elvote_core') });
  await core.connect();
  sup = call((await login('9000000001')).token);
  team = ((await sup.get('/v1/admin/customers')).json() as { id: string; partyName: string; acNo: number }[])
    .find((c) => c.partyName === 'Jan Vikas Party' && c.acNo === 66)!.id;
  expect((await sup.post('/v1/admin/volunteers', { mobile: '9811100091', name: 'Booth Picker Test', partyAcId: team, booths: [101] })).statusCode).toBe(200);
});
afterAll(async () => {
  const m = (await members()).find((x) => x.name === 'Booth Picker Test');
  if (m) await sup.del(`/v1/admin/customers/${team}/members/${m.membershipId}`);
  await core.query(`UPDATE memberships SET unsent = NULL, last_sync_at = NULL WHERE id IN (
    SELECT m.id FROM memberships m JOIN users u ON u.id = m.user_id WHERE u.mobile = '9000000003')`);
  await core.end();
  await app.close();
  await closeAll();
});

describe('super-admin booths', () => {
  it('TC-SB-1 the team list carries unsent and last sync (SB6)', async () => {
    const at = new Date(Date.now() - 2 * 3600_000).toISOString();
    await core.query(`UPDATE memberships SET unsent = 3, last_sync_at = $1 WHERE party_constituency_id = $2 AND user_id = (SELECT id FROM users WHERE mobile = '9000000003')`, [at, team]);
    const v = (await members()).find((x) => x.mobile === '9000000003')!;
    expect(v.unsent).toBe(3);
    expect(Date.parse(v.lastSyncAt!)).toBe(Date.parse(at));
    const fresh = (await members()).find((x) => x.name === 'Booth Picker Test')!;
    expect(fresh.unsent).toBeNull();
    expect(fresh.lastSyncAt).toBeNull();
  });

  it('TC-SB-2 Users page route takes more than 20 booths (SB7)', async () => {
    const m = (await members()).find((x) => x.name === 'Booth Picker Test')!;
    const r = await sup.patch(`/v1/admin/memberships/${m.membershipId}`, { reason: 'test all booths', booths: ALL });
    expect(r.statusCode).toBe(200);
    expect((await members()).find((x) => x.name === 'Booth Picker Test')!.booths).toEqual(ALL);
    const a = await core.query(`SELECT 1 FROM audit_log WHERE action = 'member.update' AND entity_id = $1`, [m.membershipId]);
    expect(a.rowCount).toBeGreaterThan(0);
  });

  it('TC-SB-3 more than 50 numbers: refused only because the booths do not exist (SB7)', async () => {
    const m = (await members()).find((x) => x.name === 'Booth Picker Test')!;
    const put = await sup.put(`/v1/admin/customers/${team}/members/${m.membershipId}/booths`, { booths: SIXTY });
    expect(put.statusCode).toBe(422);
    expect(put.json().error).toBe('booth_invalid');
    const add = await sup.post('/v1/admin/volunteers', { mobile: '9811100092', name: 'Too Many', partyAcId: team, booths: SIXTY });
    expect(add.json().error).toBe('booth_invalid');
    const patch = await sup.patch(`/v1/admin/memberships/${m.membershipId}`, { reason: 'test sixty', booths: SIXTY });
    expect(patch.json().error).toBe('booth_invalid');
    expect((await members()).find((x) => x.name === 'Booth Picker Test')!.booths).toEqual(ALL); // unchanged
  });

  it('TC-SB-4 team page route saves the whole assembly, then a smaller list', async () => {
    const m = (await members()).find((x) => x.name === 'Booth Picker Test')!;
    expect((await sup.put(`/v1/admin/customers/${team}/members/${m.membershipId}/booths`, { booths: ALL })).statusCode).toBe(200);
    expect((await sup.put(`/v1/admin/customers/${team}/members/${m.membershipId}/booths`, { booths: [101, 125] })).statusCode).toBe(200);
    expect((await members()).find((x) => x.name === 'Booth Picker Test')!.booths).toEqual([101, 125]);
  });

  it('TC-SB-5 the team admin approve limit is 50 (spec admin-booths AB14, was 20)', async () => {
    const tok = (await login('9000000002')).token;
    const mid = await membership(tok, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
    const m = (await members()).find((x) => x.name === 'Booth Picker Test')!;
    const r = await call(tok).post(`/v1/m/${mid}/team/${m.membershipId}/approve`, { booths: Array.from({ length: 51 }, (_, i) => 101 + i) });
    expect(r.statusCode).toBe(422);
  });

  it('TC-SB-6 only the super-admin (O1)', async () => {
    const m = (await members()).find((x) => x.name === 'Booth Picker Test')!;
    const adm = call((await login('9000000002')).token);
    const vol = call((await login('9000000003')).token);
    expect((await adm.put(`/v1/admin/customers/${team}/members/${m.membershipId}/booths`, { booths: [101] })).statusCode).toBe(403);
    expect((await vol.patch(`/v1/admin/memberships/${m.membershipId}`, { reason: 'nope nope', booths: [101] })).statusCode).toBe(403);
    expect((await adm.get(`/v1/admin/customers/${team}/members`)).statusCode).toBe(403);
  });
});
