/** TC-OE-1 … TC-OE-11 (docs/test-cases/old-epic.md): old-style EPIC numbers in the upload, polling-day find and voter search. */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { checkRow } from '../src/lib/imports.js';
import { app, call, login, membership, start } from './helpers.js';

const epicOf = (epic: string) => checkRow({ part_no: '1', sno: '1', epic, name: 'Test Voter', gender: 'M' });
const OWN = 'UP/75/123/0123456';
const OTHER = 'UP/75/999/0000001';

let adm: ReturnType<typeof call>;
let vol: ReturnType<typeof call>;
let sup: ReturnType<typeof call>;
let supToken: string;
let amid: string;
let vmid: string;
let db: pg.Client;
const saved: { id: string; epic: string }[] = [];

beforeAll(async () => {
  await start();
  const a = (await login('9000000002')).token;
  const v = (await login('9000000003')).token;
  supToken = (await login('9000000001')).token;
  adm = call(a);
  vol = call(v);
  sup = call(supToken);
  amid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  vmid = await membership(v, (m) => m.role === 'volunteer' && m.acNo === 66);
  const booths: number[] = (await vol.get('/v1/me')).json().memberships.find((x: { id: string }) => x.id === vmid).booths;
  db = new pg.Client({ connectionString: superUrl('t_elvote_pb') });
  await db.connect();
  // Give one voter in the volunteer's booth and one voter in another booth an old-style EPIC (restored after).
  const own = await db.query<{ id: string; epic: string }>(`SELECT id::text, epic FROM voters WHERE ac_no = 66 AND part_no = $1 AND status IN ('active','added') ORDER BY sno LIMIT 1`, [booths[0]]);
  const other = await db.query<{ id: string; epic: string }>(`SELECT id::text, epic FROM voters WHERE ac_no = 66 AND NOT (part_no = ANY($1::smallint[])) AND status IN ('active','added') ORDER BY part_no, sno LIMIT 1`, [booths]);
  for (const [row, epic] of [[own.rows[0], OWN], [other.rows[0], OTHER]] as const) {
    saved.push(row);
    await db.query('UPDATE voters SET epic = $2 WHERE ac_no = 66 AND id = $1', [row.id, epic]);
  }
});

afterAll(async () => {
  for (const r of saved) await db.query('UPDATE voters SET epic = $2 WHERE ac_no = 66 AND id = $1', [r.id, r.epic]);
  await db.end();
  await app.close();
  await closeAll();
});

describe('B1 upload accepts old-style EPICs', () => {
  it('TC-OE-1 old style stored as given', () => {
    for (const e of ['UP/75/123/0123456', 'UP/75/123/012345', 'ABC/75/123/0123456']) expect([e, epicOf(e).data?.epic]).toEqual([e, e]);
  });
  it('TC-OE-2 backslash, lower case and spaces normalised', () => {
    for (const e of ['up\\75\\123\\0123456', ' UP / 75 / 123 / 0123456 ', 'Up/75\\123/0123456']) expect([e, epicOf(e).data?.epic]).toEqual([e, OWN]);
  });
  it('TC-OE-3 ABC/1234567 loses the slash', () => {
    expect(epicOf('ABC/1234567').data?.epic).toBe('ABC1234567');
  });
  it('TC-OE-4 new style unchanged', () => {
    expect(epicOf('ABC1234567').data?.epic).toBe('ABC1234567');
    expect(epicOf('abc1234567').data?.epic).toBe('ABC1234567');
  });
  it('TC-OE-5 still rejected', () => {
    for (const e of ['XYZ', '12345', 'UP/75/123', 'UP-75-123-0123456', 'U/75/123/0123456', 'UP/75/123/01234567', 'UP/7/123/0123456', 'UPXY/75/123/0123456'])
      expect([e, epicOf(e).error]).toEqual([e, 'EPIC looks wrong']);
  });
  it('TC-OE-6 the same old EPIC written with / and \\ in one file is a repeat', async () => {
    const b = '----elvote' + Math.random().toString(16).slice(2);
    const csv = ['part_no,sno,epic,name,gender', '1,1,UP/75/555/0000001,Ram Kumar,M', '1,2,up\\75\\555\\0000001,Ram Kumar,M', '1,3,OEX1234567,Sita Devi,F'].join('\n');
    const fields = { stateCode: 'PB', acNo: '97', acName: 'Old Epic Test', rollKind: 'draft' };
    const parts = Object.entries(fields).map(([k, v]) => `--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`);
    parts.push(`--${b}\r\nContent-Disposition: form-data; name="file"; filename="roll.csv"\r\nContent-Type: text/csv\r\n\r\n${csv}\r\n--${b}--\r\n`);
    const r = await app.inject({ method: 'POST', url: '/v1/admin/imports', payload: Buffer.from(parts.join(''), 'utf8'), headers: { authorization: `Bearer ${supToken}`, 'content-type': `multipart/form-data; boundary=${b}` } });
    expect(r.statusCode).toBe(200);
    const job = (await sup.get(`/v1/admin/imports/${r.json().jobId}?state=PB`)).json();
    expect(job).toMatchObject({ rows_total: 3, rows_ok: 2, rows_failed: 1 });
    expect(job.errors).toEqual([{ row: 3, error: 'EPIC repeated in this file' }]);
    expect((await sup.post(`/v1/admin/imports/${r.json().jobId}/cancel?state=PB`)).statusCode).toBe(200);
  });
});

describe('B2 polling day finds old-style EPICs', () => {
  const find = (qs: string) => vol.get(`/v1/m/${vmid}/polling/find?${qs}`);
  it('TC-OE-7 q with / or \\, epic with spaces', async () => {
    for (const qs of [`q=${encodeURIComponent(OWN)}`, `q=${encodeURIComponent('up\\75\\123\\0123456')}`, `epic=${encodeURIComponent('UP / 75 / 123 / 0123456')}`]) {
      const r = await find(qs);
      expect([qs, r.statusCode]).toEqual([qs, 200]);
      expect([qs, r.json().items.map((x: { id: string }) => x.id)]).toEqual([qs, [saved[0].id]]);
    }
  });
  it('TC-OE-8 new style and booth + S.No unchanged', async () => {
    const other = (await db.query<{ epic: string; part_no: number; sno: number }>(`SELECT epic, part_no, sno FROM voters WHERE ac_no = 66 AND epic ~ '^[A-Z]{3}[0-9]{7}$' AND status IN ('active','added') LIMIT 1`)).rows[0];
    expect((await find(`epic=${other.epic.toLowerCase()}`)).json().items).toHaveLength(1);
    expect((await find(`q=${other.epic.toLowerCase()}`)).json().items).toHaveLength(1);
    expect((await find(`part=${other.part_no}&sno=${other.sno}`)).json().items).toHaveLength(1);
  });
});

describe('B3 voter search finds old-style EPICs', () => {
  const ids = async (who: ReturnType<typeof call>, mid: string, qs: string) => {
    const r = await who.get(`/v1/m/${mid}/search?${qs}`);
    expect([qs, r.statusCode]).toEqual([qs, 200]);
    const body = r.json(); // q search answers a list; structured search answers { items }
    return ((Array.isArray(body) ? body : body.items) as { id: string }[]).map((x) => x.id);
  };
  it('TC-OE-9 admin q = start of an old EPIC (/ or \\) searches EPICs', async () => {
    expect(await ids(adm, amid, `q=${encodeURIComponent('UP/75/123')}`)).toEqual([saved[0].id]);
    expect(await ids(adm, amid, `q=${encodeURIComponent('up\\75\\123')}`)).toEqual([saved[0].id]);
    expect((await ids(adm, amid, `q=${encodeURIComponent('UP/75')}`)).sort()).toEqual([saved[0].id, saved[1].id].sort());
  });
  it('TC-OE-10 admin epic= with backslashes', async () => {
    expect(await ids(adm, amid, `epic=${encodeURIComponent('up\\75\\123\\0123456')}`)).toEqual([saved[0].id]);
  });
  it('TC-OE-11 volunteer q search keeps booth scope', async () => {
    expect(await ids(vol, vmid, `q=${encodeURIComponent('UP/75/123')}`)).toEqual([saved[0].id]);
    expect(await ids(vol, vmid, `q=${encodeURIComponent('UP/75/999')}`)).toEqual([]);
  });
});
