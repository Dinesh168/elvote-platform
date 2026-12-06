/** TC-TV-1..7 (docs/test-cases/task-visits.md): each task is tracked on its own; the admin sees who went. */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { app, call, login, membership, start } from './helpers.js';

let pb: pg.Client;
let adm: ReturnType<typeof call>;
let vol: ReturnType<typeof call>;
let amid: string;
let vmid: string;
let volUser: string;
let voters: { id: string; group?: string }[];
const made: string[] = [];
const ist = (d = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(Date.now() + d * 86_400_000));
const change = (voterId: string, patch: object, clientAt = new Date().toISOString()) =>
  vol.post(`/v1/m/${vmid}/voters/${voterId}/changes`, { opId: crypto.randomUUID(), clientAt, patch });
const task = async (id: string) => (await adm.get(`/v1/m/${amid}/drives`)).json().find((x: { id: string }) => x.id === id);
const mk = async (name: string, startsOn: string, endsOn: string) => {
  const r = await adm.post(`/v1/m/${amid}/drives`, { kind: 'other', customName: name, startsOn, endsOn, scope: 'booths', booths: [112] });
  expect(r.statusCode, r.body).toBeLessThan(300);
  made.push(r.json().id);
  return r.json().id as string;
};

beforeAll(async () => {
  await start();
  pb = new pg.Client({ connectionString: superUrl('t_elvote_pb') });
  await pb.connect();
  const a = (await login('9000000002')).token;
  const v = (await login('9000000003')).token;
  adm = call(a);
  vol = call(v);
  amid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  vmid = await membership(v, (m) => m.role === 'volunteer' && m.acNo === 66);
  volUser = (await vol.get('/v1/me')).json().user.id;
  voters = (await vol.get(`/v1/m/${vmid}/voters?booth=112`)).json().voters.slice(10, 14);
});

afterAll(async () => {
  for (const id of made) await adm.del(`/v1/m/${amid}/drives/${id}`);
  for (const v of voters) await change(v.id, { group: v.group ?? null });
  await pb.end();
  await app.close();
  await closeAll();
});

describe('V1 / V3 a visit counts for one task only', () => {
  it('TC-TV-1..4 Met ✓ counts once; a change inside the task counts; a change outside does not; by volunteer', async () => {
    const t1 = await mk('TV one', ist(0), ist(2));
    const t2 = await mk('TV two', ist(0), ist(2));
    expect((await task(t1)).completed).toBe(0);
    expect((await change(voters[0].id, { task: t1 })).statusCode).toBe(200); // Met ✓
    expect((await change(voters[0].id, { task: t1 })).statusCode).toBe(200); // again: still one visit
    expect((await change(voters[1].id, { group: 'our', task: t1 })).statusCode).toBe(200); // a change inside the task
    expect((await change(voters[2].id, { group: 'our' })).statusCode).toBe(200); // outside any task
    const d1 = await task(t1);
    expect(d1.completed).toBe(2);
    expect(d1.byVolunteer).toEqual([expect.objectContaining({ userId: volUser, visits: 2, name: expect.any(String) })]);
    expect((await task(t2)).completed).toBe(0); // the other task is untouched
    expect((await change(voters[0].id, { task: t2 })).statusCode).toBe(200);
    expect((await task(t2)).completed).toBe(1);
  });

  it('TC-TV-5 a visit-only change for a task not running now is refused; with a field it saves without a visit', async () => {
    const later = await mk('TV later', ist(3), ist(5));
    const r = await change(voters[3].id, { task: later });
    expect(r.statusCode).toBe(409);
    expect(r.json().error).toBe('task_closed');
    expect((await change(voters[3].id, { group: 'target', task: later })).statusCode).toBe(200);
    expect((await task(later)).completed).toBe(0);
  });

  it('TC-TV-6 the volunteer sees which voters are done for each task', async () => {
    const t1 = made[0];
    const mine = (await vol.get(`/v1/m/${vmid}/tasks`)).json().find((x: { id: string }) => x.id === t1);
    expect(mine.mode).toBe('visits');
    expect(new Set(mine.visited)).toEqual(new Set([voters[0].id, voters[1].id].map(String)));
  });

  it('TC-TV-7 a task made before the change keeps the old rule (any contact during its dates)', async () => {
    const old = await mk('TV old rule', ist(0), ist(2));
    await pb.query(`UPDATE drives SET progress_mode = 'contacts' WHERE id = $1`, [old]);
    expect((await task(old)).completed).toBeGreaterThanOrEqual(3); // voters 1, 2, 3 were contacted today
    expect((await task(old)).mode).toBe('contacts');
  });
});
