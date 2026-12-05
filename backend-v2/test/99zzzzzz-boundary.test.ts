/** TC-AB-* (docs/test-cases/assembly-boundary.md): assembly outline for the admin map. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll } from '../src/db/pools.js';
import { app, call, login, membership, start } from './helpers.js';

let sup: ReturnType<typeof call>, amit: ReturnType<typeof call>, suresh: ReturnType<typeof call>, vikram: ReturnType<typeof call>;
let a66: string, a50: string, v66: string, h12: string, pc66: string;

const square = (lng: number, lat: number, d = 0.05) => [[[lng, lat], [lng + d, lat], [lng + d, lat + d], [lng, lat + d], [lng, lat]]];
const fc = (features: unknown[]) => JSON.stringify({ type: 'FeatureCollection', features });
const feat = (ac: number, name: string, coords: unknown, type = 'Polygon') => ({ type: 'Feature', properties: { AC_NO: ac, AC_NAME: name }, geometry: { type, coordinates: coords } });

beforeAll(async () => {
  await start();
  sup = call((await login('9000000001')).token);
  const at = (await login('9000000002')).token; amit = call(at);
  const st = (await login('9000000003')).token; suresh = call(st);
  const vt = (await login('9000000005')).token; vikram = call(vt);
  a66 = await membership(at, (m) => m.role === 'admin' && m.acNo === 66);
  a50 = await membership(at, (m) => m.role === 'admin' && m.acNo === 50);
  v66 = await membership(st, (m) => m.role === 'volunteer' && m.acNo === 66);
  h12 = await membership(vt, (m) => m.role === 'admin' && m.acNo === 12);
  pc66 = (await amit.get('/v1/me')).json().memberships.find((m: { id: string }) => m.id === a66).partyAcId;
});
afterAll(async () => {
  await app.close();
  await closeAll();
});

describe('upload (B1)', () => {
  it('TC-AB-1 super-admin uploads outlines', async () => {
    const r = await sup.post('/v1/admin/boundaries', { stateCode: 'PB', geojson: fc([feat(66, 'Rampur', square(75.5, 31.0)), feat(50, 'Nawanpind', [square(75.6, 31.3), square(75.8, 31.3)], 'MultiPolygon')]) });
    expect(r.statusCode).toBe(200);
    expect(r.json().acs).toEqual([50, 66]);
    const l = (await sup.get('/v1/admin/boundaries?state=PB')).json().items;
    expect(l.map((x: { acNo: number }) => x.acNo)).toEqual([50, 66]);
    expect(l[0]).toMatchObject({ name: 'Nawanpind', points: 10 });
  });

  it('TC-AB-2 re-upload replaces only the ACs in the file', async () => {
    expect((await sup.post('/v1/admin/boundaries', { stateCode: 'PB', geojson: fc([feat(66, 'Rampur', square(75.5, 31.0, 0.1))]) })).statusCode).toBe(200);
    const g = (await amit.get(`/v1/m/${a66}/boundary`)).json();
    expect(g.geometry.coordinates[0][1][0]).toBeCloseTo(75.6);
    expect((await amit.get(`/v1/m/${a50}/boundary`)).statusCode).toBe(200);
  });

  it('TC-AB-3 bad files', async () => {
    for (const geojson of ['not json', fc([]), fc([{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: square(75, 31) } }]),
      fc([feat(66, 'x', [75, 31], 'Point')]), fc([feat(66, 'x', square(10, 50))])]) {
      const r = await sup.post('/v1/admin/boundaries', { stateCode: 'PB', geojson });
      expect(r.statusCode).toBe(422);
      expect(r.json().error).toBe('invalid_geojson');
    }
  });

  it('TC-AB-4 only the super-admin', async () => {
    const body = { stateCode: 'PB', geojson: fc([feat(66, 'x', square(75, 31))]) };
    expect((await amit.post('/v1/admin/boundaries', body)).statusCode).toBe(403);
    expect((await suresh.post('/v1/admin/boundaries', body)).statusCode).toBe(403);
  });
});

describe('team read (B2)', () => {
  it('TC-AB-5/6 each team gets its own AC', async () => {
    const g66 = (await amit.get(`/v1/m/${a66}/boundary`)).json();
    expect(g66).toMatchObject({ acNo: 66, name: 'Rampur' });
    expect(g66.geometry.type).toBe('Polygon');
    const g50 = (await amit.get(`/v1/m/${a50}/boundary`));
    expect(g50.json()).toMatchObject({ acNo: 50 });
    expect(g50.json().geometry.type).toBe('MultiPolygon');
    expect(String(g50.headers['cache-control'])).toContain('private');
  });
  it('TC-AB-7 volunteers do not get it', async () => {
    expect((await suresh.get(`/v1/m/${v66}/boundary`)).statusCode).toBe(403);
  });
  it('TC-AB-8 no outline loaded', async () => {
    const r = await vikram.get(`/v1/m/${h12}/boundary`);
    expect(r.statusCode).toBe(404);
    expect(r.json().error).toBe('no_boundary');
  });
  it('TC-AB-9 super-admin inside the team', async () => {
    expect((await sup.get(`/v1/m/${pc66}/boundary`)).json().acNo).toBe(66);
  });
});
