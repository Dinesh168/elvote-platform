/** TC-SP-3..8 (docs/test-cases/surnames-places.md). */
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
const NAMES = ['Zqtest Alpha Surnamex', 'Beta SURNAMEX', 'Onlyone', 'Zz 9'];
const EPIC = (i: number) => `SPTEST${i}`;

const list = (q: string, who = adm) => who.get(`/v1/m/${mid}/surnames${q}`);
const booths = (q: string) => adm.get(`/v1/m/${mid}/surnames/booths${q}`);

beforeAll(async () => {
  await start();
  st = new pg.Client({ connectionString: superUrl('t_elvote_pb') });
  await st.connect();
  const a = (await login('9000000002')).token;
  adm = call(a);
  mid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  const v = (await login('9000000003')).token;
  vol = call(v);
  vmid = await membership(v, (m) => m.role === 'volunteer' && m.acNo === 66);
  const booth = (await st.query<{ id: string }>('SELECT id FROM booths WHERE ac_no = 66 AND part_no = 113')).rows[0].id;
  await st.query('DELETE FROM voters WHERE ac_no = 66 AND epic LIKE $1', ['SPTEST%']);
  for (const [i, n] of NAMES.entries()) {
    await st.query(`INSERT INTO voters (ac_no, part_no, booth_id, sno, epic, name, gender, age) VALUES (66, 113, $1, $2, $3, $4, 'M', 40)`, [booth, 99000 + i, EPIC(i), n]);
  }
});

afterAll(async () => {
  await st.query('DELETE FROM voters WHERE ac_no = 66 AND epic LIKE $1', ['SPTEST%']);
  await st.end();
  await app.close();
  await closeAll();
});

describe('O1 / A1 surnames of the chosen booths', () => {
  it('TC-SP-3 two real words needed; capitals merged; the rest is No surname', async () => {
    const r = await list('?kind=booth&keys=113');
    expect(r.statusCode).toBe(200);
    const d = r.json();
    const x = d.surnames.find((s: { surname: string }) => s.surname === 'Surnamex');
    expect(x.total).toBe(2);
    expect(d.surnames.some((s: { surname: string }) => s.surname === 'Onlyone' || s.surname === '9')).toBe(false);
    expect(d.noSurname.total).toBeGreaterThanOrEqual(2);
  });

  it('TC-SP-4 several booths are counted together', async () => {
    const one = (await list('?kind=booth&keys=112')).json();
    const both = (await list('?kind=booth&keys=112&keys=113')).json();
    const only113 = (await list('?kind=booth&keys=113')).json();
    expect(one.surnames.some((s: { surname: string }) => s.surname === 'Surnamex')).toBe(false);
    expect(both.surnames.find((s: { surname: string }) => s.surname === 'Surnamex').total).toBe(2);
    expect(both.voters).toBe(one.voters + only113.voters);
  });

  it('TC-SP-5 the place lists for the picker', async () => {
    const d = (await list('')).json();
    expect(Array.isArray(d.places.zones)).toBe(true);
    expect(Array.isArray(d.places.blocks)).toBe(true);
    expect(Array.isArray(d.places.areas)).toBe(true);
    expect(d.places.booths.some((b: { key: string }) => b.key === '113')).toBe(true);
  });
});

describe('A3 one surname booth by booth', () => {
  it('TC-SP-6 booth counts add up; No surname too', async () => {
    const r = await booths('?surname=Surnamex&kind=booth&keys=112&keys=113');
    expect(r.statusCode).toBe(200);
    const d = r.json();
    expect(d).toMatchObject({ surname: 'Surnamex', total: 2 });
    expect(d.booths).toEqual([expect.objectContaining({ no: 113, total: 2 })]);
    const none = (await booths('?none=1&kind=booth&keys=113')).json();
    const listed = (await list('?kind=booth&keys=113')).json();
    expect(none.surname).toBeNull();
    expect(none.total).toBe(listed.noSurname.total);
    expect(none.booths.reduce((a: number, b: { total: number }) => a + b.total, 0)).toBe(none.total);
  });
});

describe('B1 compatibility and access', () => {
  it('TC-SP-7 old ?booth= still works; volunteers refused; bad kind refused', async () => {
    const old = (await list('?booth=113')).json();
    expect(old.surnames.find((s: { surname: string }) => s.surname === 'Surnamex').total).toBe(2);
    expect((await vol.get(`/v1/m/${vmid}/surnames`)).statusCode).toBe(403);
    expect((await list('?kind=planet&keys=1')).statusCode).toBe(422);
  });

  it('TC-SP-8 no voter names or EPIC numbers in the answers', async () => {
    const a = (await list('?kind=booth&keys=113')).body;
    const b = (await booths('?none=1&kind=booth&keys=113')).body;
    for (const body of [a, b]) {
      expect(body).not.toContain('Zqtest Alpha');
      expect(body).not.toContain('SPTEST');
      expect(body).not.toContain('Onlyone');
    }
  });
});
