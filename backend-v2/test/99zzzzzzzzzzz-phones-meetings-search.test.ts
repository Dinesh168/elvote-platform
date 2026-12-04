/** TC-DL / TC-MP-3 / TC-VM / TC-IV / TC-SR (docs/test-cases/phones-meetings-search.md). */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { app, call, login, membership, start } from './helpers.js';

let st: pg.Client;
let adm: ReturnType<typeof call>;
let vol: ReturnType<typeof call>;
let mid: string;
let vmid: string;
const made: string[] = [];
const issues: string[] = [];

const iso = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();
const ev = (place: Record<string, unknown>, from: number, title: string) =>
  ({ kind: 'personal', title, startsAt: iso(from), endsAt: iso(from + 1), place, contactName: 'Ram', contactPhone: '9876543210', remindMin: 0 });
const create = async (place: Record<string, unknown>, from: number, title: string) => {
  const r = await adm.post(`/v1/m/${mid}/events`, ev(place, from, title));
  expect(r.statusCode).toBe(200);
  made.push(r.json().id);
  return r.json().id as string;
};
/** A finished meeting (the API refuses past times), copied from a made one. */
const past = async (from: string, title: string) => {
  const r = await st.query<{ id: string }>(
    `INSERT INTO team_events (party_id, party_ac_id, ac_no, kind, title, starts_at, ends_at, place_level, part_no, contact_name, contact_phone, created_by)
     SELECT party_id, party_ac_id, ac_no, kind, $2, now() - interval '3 hours', now() - interval '2 hours', place_level, part_no, contact_name, contact_phone, created_by
       FROM team_events WHERE id = $1 RETURNING id`, [from, title]);
  made.push(r.rows[0].id);
  return r.rows[0].id;
};
const summary = async (q = '') => (await adm.get(`/v1/m/${mid}/events/summary${q}`)).json();

beforeAll(async () => {
  await start();
  st = new pg.Client({ connectionString: superUrl('t_elvote_pb') });
  await st.connect();
  const a = (await login('9000000002')).token;
  const v = (await login('9000000003')).token;
  adm = call(a);
  vol = call(v);
  mid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  vmid = await membership(v, (m) => m.role === 'volunteer' && m.acNo === 66);
});
afterAll(async () => {
  if (made.length) await st.query('DELETE FROM team_events WHERE id = ANY($1::uuid[])', [made]);
  if (issues.length) await st.query('DELETE FROM issues WHERE id = ANY($1::uuid[])', [issues]);
  await st.end();
  await app.close();
  await closeAll();
});

describe('A3 delete a meeting', () => {
  it('TC-DL-1 deleting a completed meeting removes it from counts and lists, keeps the row', async () => {
    const up = await create({ level: 'booth', booth: 113 }, 30, 'Del base');
    const done = await past(up, 'Del done');
    const before = await summary('?booth=113');
    expect((await adm.del(`/v1/m/${mid}/events/${done}?hard=1`)).statusCode).toBe(200);
    const after = await summary('?booth=113&list=completed');
    expect(after.completed).toBe(before.completed - 1);
    expect(after.items.map((x: { id: string }) => x.id)).not.toContain(done);
    const row = (await st.query('SELECT removed_at, removed_by, deleted_at FROM team_events WHERE id = $1', [done])).rows[0];
    expect(row.removed_at).not.toBeNull();
    expect(row.removed_by).not.toBeNull();
  });
  it('TC-DL-2 deleting a cancelled meeting lowers Cancelled', async () => {
    const id = await create({ level: 'booth', booth: 113 }, 31, 'Del cancelled');
    expect((await adm.del(`/v1/m/${mid}/events/${id}`)).statusCode).toBe(200); // cancel
    const before = (await summary('?booth=113')).cancelled;
    expect((await adm.del(`/v1/m/${mid}/events/${id}?hard=1`)).statusCode).toBe(200);
    expect((await summary('?booth=113')).cancelled).toBe(before - 1);
    expect((await adm.del(`/v1/m/${mid}/events/${id}?hard=1`)).statusCode).toBe(404); // already gone
  });
  it('TC-DL-3 deleting an upcoming meeting removes it from the calendar', async () => {
    const id = await create({ level: 'assembly' }, 32, 'Del upcoming');
    expect((await adm.del(`/v1/m/${mid}/events/${id}?hard=1`)).statusCode).toBe(200);
    const d = new Date().toISOString().slice(0, 10);
    const e = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    const list = (await adm.get(`/v1/m/${mid}/events?from=${d}&to=${e}`)).json().events.map((x: { id: string }) => x.id);
    expect(list).not.toContain(id);
  });
  it('TC-DL-4 volunteers cannot delete', async () => {
    const id = await create({ level: 'assembly' }, 33, 'Del by volunteer');
    expect((await vol.del(`/v1/m/${vmid}/events/${id}?hard=1`)).statusCode).toBe(403);
  });
});

describe('A2 map scheduled meetings', () => {
  it('TC-MP-3 meetingsNext counts upcoming booth meetings; cancelled / deleted are left out', async () => {
    const before = ((await adm.get(`/v1/m/${mid}/map`)).json() as { no: number; meetingsNext: number }[]).find((b) => b.no === 112)!.meetingsNext;
    await create({ level: 'booth', booth: 112 }, 40, 'Next one');
    const c = await create({ level: 'booth', booth: 112 }, 41, 'Next cancelled');
    await adm.del(`/v1/m/${mid}/events/${c}`);
    const d = await create({ level: 'booth', booth: 112 }, 42, 'Next deleted');
    await adm.del(`/v1/m/${mid}/events/${d}?hard=1`);
    const after = ((await adm.get(`/v1/m/${mid}/map`)).json() as { no: number; meetingsNext: number }[]).find((b) => b.no === 112)!.meetingsNext;
    expect(after).toBe(before + 1);
  });
});

describe('A5 volunteers see no meetings', () => {
  it('TC-VM-1 events list is empty for a volunteer, full for the admin', async () => {
    await create({ level: 'booth', booth: 112 }, 50, 'For admins only');
    const d = new Date().toISOString().slice(0, 10);
    const e = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    const v = (await vol.get(`/v1/m/${vmid}/events?from=${d}&to=${e}`)).json();
    expect(v).toEqual({ events: [], canEdit: false });
    expect((await adm.get(`/v1/m/${mid}/events?from=${d}&to=${e}`)).json().events.length).toBeGreaterThan(0);
  });
});

describe('A6 issues an admin reported are hidden from volunteers', () => {
  it('TC-IV-1 list, counts and open', async () => {
    const a = randomUUID();
    expect((await adm.post(`/v1/m/${mid}/issues`, { id: a, booth: 112, category: 'road', title: 'Admin only pothole' })).statusCode).toBe(200);
    issues.push(a);
    const v = (await vol.post(`/v1/m/${vmid}/issues`, { id: randomUUID(), booth: 112, category: 'water', title: 'Volunteer hand pump' })).json();
    issues.push(v.id);
    const vl = (await vol.get(`/v1/m/${vmid}/issues?booth=112`)).json();
    expect(vl.issues.some((i: { id: string }) => i.id === a)).toBe(false);
    expect(vl.issues.some((i: { id: string }) => i.id === v.id)).toBe(true);
    const n = (await st.query(`SELECT count(*)::int AS n FROM issues WHERE part_no IN (112, 113) AND deleted_at IS NULL AND created_role = 'volunteer'
                                  AND party_ac_id = (SELECT party_ac_id FROM issues WHERE id = $1)`, [a])).rows[0].n;
    const c = (await vol.get(`/v1/m/${vmid}/issues`)).json().counts;
    expect(c.open + c.in_progress + c.resolved).toBe(n);
    expect((await vol.get(`/v1/m/${vmid}/issues/${a}`)).statusCode).toBe(404);
    const al = (await adm.get(`/v1/m/${mid}/issues?booth=112`)).json();
    expect(al.issues.some((i: { id: string }) => i.id === a)).toBe(true);
    expect(al.issues.some((i: { id: string }) => i.id === v.id)).toBe(true);
  });
});

describe('A8 voter search', () => {
  let name = '';
  beforeAll(async () => {
    // a two-word English name in booth 112 whose second word is 3+ letters
    name = (await st.query<{ name: string }>(
      `SELECT name FROM voters WHERE ac_no = 66 AND part_no = 112 AND name ~ '^[A-Za-z]{4,} [A-Za-z]{3,}$' ORDER BY sno LIMIT 1`)).rows[0]?.name ?? '';
    expect(name).not.toBe('');
  });
  it('TC-SR-1 a name whose word starts with the text comes before names that only contain it', async () => {
    const w = name.split(' ')[1].slice(0, 3).toLowerCase();
    const r = (await adm.get(`/v1/m/${mid}/search?q=${w}`)).json() as { name: string }[];
    expect(r.length).toBeGreaterThan(0);
    const starts = (n: string) => n.toLowerCase().split(/[\s,/()-]+/).some((x) => x.startsWith(w));
    const firstOther = r.findIndex((x) => !starts(x.name));
    const lastStart = r.map((x) => starts(x.name)).lastIndexOf(true);
    if (firstOther >= 0) expect(lastStart).toBeLessThan(firstOther);
  });
  it('TC-SR-2 a spelling slip still finds the voter, marked as a close match', async () => {
    const first = name.split(' ')[0];
    const slip = first.slice(0, 2) + first[2] + first.slice(2); // doubled 3rd letter: "Gurpreet" → "Gurrpreet"
    const r = (await adm.get(`/v1/m/${mid}/search?q=${encodeURIComponent(slip)}`)).json() as { name: string; close?: boolean }[];
    // many voters share the first name; the best 20 come back, each with that first name and marked close
    const same = (x: { name: string }) => x.name.split(' ')[0].toLowerCase() === first.toLowerCase();
    expect(r.length).toBeGreaterThan(0);
    expect(r.some(same)).toBe(true);
    expect(r.every((x) => x.close)).toBe(true);
    // the admin Search screen uses the name form
    const s = (await adm.get(`/v1/m/${mid}/search?name=${encodeURIComponent(slip)}`)).json().items as { name: string; close?: boolean }[];
    expect(s.some(same)).toBe(true);
    expect(s.every((x) => x.close)).toBe(true);
  });
  it('TC-SR-9 name form: a word start ranks before contains', async () => {
    const w = name.split(' ')[1].slice(0, 3).toLowerCase();
    const s = (await adm.get(`/v1/m/${mid}/search?name=${w}`)).json().items as { name: string }[];
    expect(s.length).toBeGreaterThan(0);
    const starts = (n: string) => n.toLowerCase().split(/[\s,/()-]+/).some((x) => x.startsWith(w));
    const firstOther = s.findIndex((x) => !starts(x.name));
    if (firstOther >= 0) expect(s.map((x) => starts(x.name)).lastIndexOf(true)).toBeLessThan(firstOther);
  });
});
