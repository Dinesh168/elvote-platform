/** TC-DM-5 (docs/test-cases/dash-menu-text.md): booth-stats rows carry the Map strength. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll } from '../src/db/pools.js';
import { app, call, login, membership, start } from './helpers.js';

let adm: ReturnType<typeof call>;
let mid: string;

beforeAll(async () => {
  await start();
  const a = (await login('9000000002')).token;
  adm = call(a);
  mid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
});

afterAll(async () => {
  await app.close();
  await closeAll();
});

describe('D2 booth strength in booth-stats', () => {
  it('TC-DM-5 every booth has S, M or W; an admin setting wins', async () => {
    const r = await adm.get(`/v1/m/${mid}/booth-stats`);
    expect(r.statusCode).toBe(200);
    const { booths } = r.json();
    expect(booths.length).toBeGreaterThan(0);
    for (const b of booths) expect(['S', 'M', 'W']).toContain(b.strength);
    const no = booths[0].no;
    expect((await adm.put(`/v1/m/${mid}/booths/${no}/strength`, { strength: 'W' })).statusCode).toBe(200);
    expect((await adm.get(`/v1/m/${mid}/booth-stats`)).json().booths.find((b: { no: number }) => b.no === no).strength).toBe('W');
    await adm.del(`/v1/m/${mid}/booths/${no}/strength`);
  });
});
