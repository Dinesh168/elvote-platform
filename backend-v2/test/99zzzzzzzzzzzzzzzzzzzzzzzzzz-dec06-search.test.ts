/** TC-I3-1, TC-I2-1 (docs/test-cases/dec06-fixes.md): admin search by mobile; volunteer search over the assembly, view only. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll } from '../src/db/pools.js';
import { app, call, login, membership, start } from './helpers.js';

let adm: ReturnType<typeof call>;
let vol: ReturnType<typeof call>;
let amid: string;
let vmid: string;
let myBooths: number[];
let ownVoter: { id: string; epic: string };
const PHONE = '9876512345';
const change = (patch: object) => vol.post(`/v1/m/${vmid}/voters/${ownVoter.id}/changes`, { opId: crypto.randomUUID(), clientAt: new Date().toISOString(), patch });

beforeAll(async () => {
  await start();
  const a = (await login('9000000002')).token;
  const v = (await login('9000000003')).token;
  adm = call(a);
  vol = call(v);
  amid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  vmid = await membership(v, (m) => m.role === 'volunteer' && m.acNo === 66);
  myBooths = (await vol.get('/v1/me')).json().memberships.find((x: { id: string }) => x.id === vmid).booths;
  ownVoter = (await vol.get(`/v1/m/${vmid}/voters?booth=${myBooths[0]}`)).json().voters[0];
  expect((await change({ mobile: PHONE })).statusCode).toBe(200);
});

afterAll(async () => {
  await change({ mobile: null });
  await app.close();
  await closeAll();
});

describe('I3 admin search by mobile', () => {
  it('TC-I3-1 a 10-digit number finds the voter; +91 / spaces are fine; short numbers and volunteers are refused', async () => {
    const r = await adm.get(`/v1/m/${amid}/search?mobile=${PHONE}`);
    expect(r.statusCode).toBe(200);
    expect(r.json().items.map((x: { id: string }) => x.id)).toContain(ownVoter.id);
    const plus = await adm.get(`/v1/m/${amid}/search?mobile=${encodeURIComponent(`+91 ${PHONE.slice(0, 5)} ${PHONE.slice(5)}`)}`);
    expect(plus.json().items.map((x: { id: string }) => x.id)).toContain(ownVoter.id);
    expect((await adm.get(`/v1/m/${amid}/search?mobile=98765`)).statusCode).toBe(422);
    expect((await adm.get(`/v1/m/${amid}/search?mobile=9000000000`)).json().items).toEqual([]);
    expect((await vol.get(`/v1/m/${vmid}/search?mobile=${PHONE}`)).statusCode).toBe(403);
  });
});

describe('I2 volunteer search, view only', () => {
  it('TC-I2-1 finds voters of other booths, without group / phone / notes; every result is view only', async () => {
    const booths: { no: number }[] = (await adm.get(`/v1/m/${amid}/booth-stats`)).json().booths;
    const other = booths.map((b) => b.no).find((n) => !myBooths.includes(n))!;
    expect(other).toBeDefined();
    const target = (await adm.get(`/v1/m/${amid}/search?name=${encodeURIComponent('a')}`)).statusCode; // name needs 3 letters
    expect(target).toBe(422);
    const r = await adm.get(`/v1/m/${amid}/avoters?booth=${other}`);
    const someone = r.statusCode === 200 && r.json().voters?.[0] ? r.json().voters[0] : (await adm.get(`/v1/m/${amid}/voters?booth=${other}`)).json().voters[0];
    const v = await vol.get(`/v1/m/${vmid}/search?epic=${someone.epic}`);
    expect(v.statusCode).toBe(200);
    const hit = v.json().items.find((x: { id: string }) => x.id === someone.id);
    expect(hit).toBeDefined();
    expect(hit).toMatchObject({ booth: other, readOnly: true });
    expect(hit.group).toBeUndefined();
    expect(hit.mobile).toBeUndefined();
    expect(hit.votedAt).toBeUndefined();
    const own = (await vol.get(`/v1/m/${vmid}/search?epic=${ownVoter.epic}`)).json().items[0];
    expect(own).toMatchObject({ id: ownVoter.id, readOnly: true });
  });
});

/** TC-I9-1: phones the team added are marked on the voter and counted per booth (not numbers already in the roll). */
describe('I9 phones collected', () => {
  it('TC-I9-1 phoneAdded on the voter; booth-stats phonesAdded counts it', async () => {
    const vs = (await vol.get(`/v1/m/${vmid}/voters?booth=${myBooths[0]}`)).json().voters;
    expect(vs.find((x: { id: string }) => x.id === ownVoter.id).phoneAdded).toBe(true);
    const b = (await adm.get(`/v1/m/${amid}/booth-stats?booth=${myBooths[0]}`)).json().booths[0];
    expect(b.phonesAdded).toBe(vs.filter((x: { phoneAdded?: boolean }) => x.phoneAdded).length);
    expect(b.phonesAdded).toBeGreaterThanOrEqual(1);
    const other = (await vol.get(`/v1/m/${vmid}/search?epic=${ownVoter.epic}`)).json().items[0];
    expect(other.phoneAdded).toBe(true); // own booth: they see it
  });
});
