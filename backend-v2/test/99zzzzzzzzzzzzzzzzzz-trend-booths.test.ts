/** TC-TB-1..3 (docs/test-cases/trend-booths.md): Whole assembly lists booths with the chosen party's strength. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll } from '../src/db/pools.js';
import { app, call, login, membership, start } from './helpers.js';

let adm: ReturnType<typeof call>;
let mid: string;
const HEAD = 'AC No.,Assembly Constituency,POLLING STATION-NUMBER,Polling Station Name,District,Tehsil,Village,State,JVP Votes,INC Votes,SAD Votes,Other Votes,Total Votes,Current Voters,Year';
// JVP (own party) follows the Map; INC 27% / 43% / 58% → M S S; SAD ~10% → W W W.
const ROWS = [
  '66,Rampur,101,School A,Rampur,T1,Alpha,Punjab,450,200,80,20,750,1050,2022',
  '66,Rampur,112,School B,Rampur,T1,Beta,Punjab,320,300,60,20,700,1050,2022',
  '66,Rampur,113,School C,Rampur,T2,Gamma,Punjab,150,350,80,20,600,950,2022',
];
type Row = { key: string; strength: 'S' | 'M' | 'W' | null; ours: number | null; margin: number | null };
const booths = async (party?: string) => {
  const r = await adm.get(`/v1/m/${mid}/trend?level=assembly${party ? `&party=${party}` : ''}`);
  expect(r.statusCode).toBe(200);
  const d = r.json();
  return { d, by: new Map((d.booths as Row[]).map((b) => [b.key, b])) };
};

beforeAll(async () => {
  await start();
  const a = (await login('9000000002')).token;
  adm = call(a);
  mid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  const sup = call((await login('9000000001')).token);
  expect((await sup.post('/v1/admin/past-results', { stateCode: 'PB', csv: [HEAD, ...ROWS].join('\n') })).statusCode).toBe(200);
});

afterAll(async () => {
  await adm.del(`/v1/m/${mid}/booths/113/strength`);
  await app.close();
  await closeAll();
});

describe('R1 / R2 Whole assembly → booths', () => {
  it('TC-TB-1 every booth with results is listed, with our %, margin and strength (own party)', async () => {
    const { d, by } = await booths();
    expect(d.booths.length).toBe(d.places.booths.length);
    for (const k of ['101', '112', '113']) expect(by.get(k)).toMatchObject({ ours: expect.any(Number), margin: expect.any(Number) });
    // Own party: the same Strong / Moderate / Weak as the Map (admin settings from earlier tests win, by design).
    const map = new Map(((await adm.get(`/v1/m/${mid}/booth-stats`)).json().booths as { no: number; strength: string }[]).map((x) => [String(x.no), x.strength]));
    for (const k of ['101', '112', '113']) expect(by.get(k)!.strength).toBe(map.get(k));
  });
});

describe('R3 strength follows the chosen party', () => {
  it('TC-TB-2 another party: strength from its own vote share', async () => {
    const inc = (await booths('INC')).by;
    expect([inc.get('101')!.strength, inc.get('112')!.strength, inc.get('113')!.strength]).toEqual(['M', 'S', 'S']);
    const sad = (await booths('SAD')).by;
    expect([sad.get('101')!.strength, sad.get('112')!.strength, sad.get('113')!.strength]).toEqual(['W', 'W', 'W']);
  });

  it('TC-TB-3 own party uses the Map setting; other parties do not', async () => {
    expect((await adm.put(`/v1/m/${mid}/booths/113/strength`, { strength: 'W' })).statusCode).toBe(200);
    expect((await booths()).by.get('113')!.strength).toBe('W');
    expect((await booths('INC')).by.get('113')!.strength).toBe('S');
  });
});
