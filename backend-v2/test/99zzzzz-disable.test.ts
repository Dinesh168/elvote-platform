/** TC-DV-* (docs/test-cases/disable-volunteer.md): an admin disables / enables a volunteer of their team. */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { app, call, login, membership, start } from './helpers.js';

let core: pg.Client;
let sup: ReturnType<typeof call>, amit: ReturnType<typeof call>, suresh: ReturnType<typeof call>, rekha: ReturnType<typeof call>;
let a66: string, a50: string, v66: string, r66: string, pc66: string;

beforeAll(async () => {
  await start();
  core = new pg.Client({ connectionString: superUrl('t_elvote_core') });
  await core.connect();
  sup = call((await login('9000000001')).token);
  const at = (await login('9000000002')).token; amit = call(at);
  const st = (await login('9000000003')).token; suresh = call(st);
  const rt = (await login('9000000004')).token; rekha = call(rt);
  a66 = await membership(at, (m) => m.role === 'admin' && m.acNo === 66);
  a50 = await membership(at, (m) => m.role === 'admin' && m.acNo === 50);
  v66 = await membership(st, (m) => m.role === 'volunteer' && m.acNo === 66);
  r66 = await membership(rt, (m) => m.role === 'admin' && m.acNo === 66);
  pc66 = (await amit.get('/v1/me')).json().memberships.find((m: { id: string }) => m.id === a66).partyAcId;
});
afterAll(async () => {
  await core.query('UPDATE memberships SET paused = false, paused_by = NULL WHERE id = $1', [v66]);
  await core.end();
  await app.close();
  await closeAll();
});

const route = (mid: string, target: string) => `/v1/m/${mid}/team/${target}/access`;

describe('disable volunteer (D1–D3)', () => {
  it('TC-DV-1 admin disables his volunteer', async () => {
    const r = await amit.patch(route(a66, v66), { paused: true });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ paused: true, pausedBy: 'admin' });
    const team = (await amit.get(`/v1/m/${a66}/team`)).json();
    expect(team.find((x: { membershipId: string }) => x.membershipId === v66)).toMatchObject({ paused: true, pausedBy: 'admin' });
  });

  it('TC-DV-2 disabled volunteer cannot use the team', async () => {
    for (const r of [
      await suresh.get(`/v1/m/${v66}/voters?booth=112`),
      await suresh.get(`/v1/m/${v66}/issues`),
      await suresh.post(`/v1/m/${v66}/changes/batch`, { ops: [{ opId: randomUUID(), voterId: '1', patch: { group: 'our' } }] }),
    ]) {
      expect(r.statusCode).toBe(403);
      expect(r.json().error).toBe('paused');
    }
  });

  it('TC-DV-3 admin enables again', async () => {
    expect((await amit.patch(route(a66, v66), { paused: false })).json()).toEqual({ paused: false, pausedBy: null });
    expect((await suresh.get(`/v1/m/${v66}/voters?booth=112`)).statusCode).toBe(200);
  });

  it('TC-DV-4 only volunteers', async () => {
    const r = await sup.patch(route(pc66, a66), { paused: true });
    expect(r.statusCode).toBe(403);
    expect(r.json().error).toBe('volunteers_only');
  });

  it('TC-DV-5 other team cannot touch the membership', async () => {
    expect((await rekha.patch(route(r66, v66), { paused: true })).statusCode).toBe(404);
    expect((await amit.patch(route(a50, v66), { paused: true })).statusCode).toBe(404); // same party, other assembly
  });

  it('TC-DV-6 volunteers cannot call it', async () => {
    expect((await suresh.patch(route(v66, v66), { paused: true })).statusCode).toBe(403);
  });

  it('TC-DV-7 admin cannot undo a provider pause', async () => {
    expect((await sup.patch(`/v1/admin/memberships/${v66}/access`, { paused: true })).statusCode).toBe(200);
    const r = await amit.patch(route(a66, v66), { paused: false });
    expect(r.statusCode).toBe(403);
    expect(r.json().error).toBe('paused_by_provider');
    expect((await sup.patch(`/v1/admin/memberships/${v66}/access`, { paused: false })).statusCode).toBe(200);
    expect((await core.query('SELECT paused, paused_by FROM memberships WHERE id = $1', [v66])).rows[0]).toEqual({ paused: false, paused_by: null });
  });

  it('TC-DV-8 super-admin inside the team', async () => {
    expect((await sup.patch(route(pc66, v66), { paused: true })).json()).toEqual({ paused: true, pausedBy: 'super_admin' });
    expect((await amit.patch(route(a66, v66), { paused: false })).statusCode).toBe(403);
    expect((await sup.patch(route(pc66, v66), { paused: false })).statusCode).toBe(200);
  });

  it('TC-DV-9 audited', async () => {
    const a = await core.query(`SELECT action, actor_role FROM audit_log WHERE entity_id = $1 AND action IN ('member.pause','member.unpause') ORDER BY at`, [v66]);
    expect(a.rows.slice(0, 2)).toEqual([{ action: 'member.pause', actor_role: 'admin' }, { action: 'member.unpause', actor_role: 'admin' }]);
  });
});
