/** TC-FS-1..4 (docs/test-cases/feature-switches.md): every switch is On by default and Off is refused by the server. */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { superUrl } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { FEATURE_KEYS } from '../src/lib/access.js';
import { app, call, login, membership, start } from './helpers.js';

let core: pg.Client;
let adm: ReturnType<typeof call>;
let vol: ReturnType<typeof call>;
let sup: ReturnType<typeof call>;
let mid: string;
let vmid: string;
let pacId: string;
let saved: { features: unknown; feature_who: unknown };
const NEW = ['meetings', 'messages', 'needs', 'vsummary', 'bell', 'winPlan', 'trace', 'search', 'places', 'dashBooths', 'dashHouses', 'dashPhones',
  'dashAge', 'dashGender', 'dashTeam', 'dashLast', 'callBtn', 'whatsapp', 'shareSlip', 'copyEpic', 'houses', 'callList', 'langSwitch'];
const set = (body: object) => sup.patch(`/v1/admin/customers/${pacId}`, body);

beforeAll(async () => {
  await start();
  core = new pg.Client({ connectionString: superUrl('t_elvote_core') });
  await core.connect();
  const a = (await login('9000000002')).token;
  adm = call(a);
  mid = await membership(a, (m) => m.role === 'admin' && m.acNo === 66 && m.partyName === 'Jan Vikas Party');
  const v = (await login('9000000003')).token;
  vol = call(v);
  vmid = await membership(v, (m) => m.role === 'volunteer' && m.acNo === 66);
  sup = call((await login('9000000001')).token);
  pacId = (await core.query<{ party_constituency_id: string }>('SELECT party_constituency_id FROM memberships WHERE id = $1', [mid])).rows[0].party_constituency_id;
  saved = (await core.query('SELECT features, feature_who FROM party_constituencies WHERE id = $1', [pacId])).rows[0];
});

afterAll(async () => {
  await core.query('UPDATE party_constituencies SET features = $2, feature_who = $3 WHERE id = $1', [pacId, saved.features, saved.feature_who]);
  await core.end();
  await app.close();
  await closeAll();
});

describe('F1 / F3 new switches, On unless turned off', () => {
  it('TC-FS-1 every new switch exists and is On for an existing team', async () => {
    for (const k of NEW) expect(FEATURE_KEYS).toContain(k);
    const me = (await adm.get('/v1/me')).json();
    const f = me.memberships.find((x: { id: string }) => x.id === mid).features;
    for (const k of NEW) expect(f[k]).toBe(true);
  });
});

describe('F2 Off is refused by the server', () => {
  it('TC-FS-2 switched-off features answer 403 feature_off', async () => {
    const off = Object.fromEntries(['messages', 'vsummary', 'trace', 'winPlan', 'trend', 'search', 'meetings', 'surnames', 'addPhone', 'residence'].map((k) => [k, false]));
    expect((await set({ features: off })).statusCode).toBe(200);
    const team = (await adm.get(`/v1/m/${mid}/team?status=approved`)).json();
    const checks: [string, Promise<{ statusCode: number; json: () => { error?: string } }>][] = [
      ['messages', adm.post(`/v1/m/${mid}/team/message`, { audience: { kind: 'all', ids: [] }, template: 'thanks' })],
      ['vsummary', adm.get(`/v1/m/${mid}/team/${team[0].membershipId}/summary`)],
      ['trace', adm.get(`/v1/m/${mid}/trace?epic=ABC1234567`)],
      ['winPlan', adm.get(`/v1/m/${mid}/win-plan`)],
      ['trend', adm.get(`/v1/m/${mid}/trend`)],
      ['search', adm.get(`/v1/m/${mid}/search?epic=ABC12345`)],
      ['meetings', adm.get(`/v1/m/${mid}/events?from=2026-12-01&to=2026-12-31`)],
      ['surnames', adm.get(`/v1/m/${mid}/surnames`)],
    ];
    for (const [k, p] of checks) {
      const r = await p;
      expect({ k, status: r.statusCode, error: r.json().error }).toEqual({ k, status: 403, error: 'feature_off' });
    }
    const { voters } = (await vol.get(`/v1/m/${vmid}/voters?booth=112`)).json();
    const change = (patch: object) => vol.post(`/v1/m/${vmid}/voters/${voters[0].id}/changes`, { opId: crypto.randomUUID(), clientAt: new Date().toISOString(), patch });
    expect((await change({ mobile: '9876500099' })).statusCode).toBe(403);
    expect((await change({ residence: 'moved' })).statusCode).toBe(403);
  });

  it('TC-FS-3 "for volunteers only" is refused for admins (who is enforced on the server)', async () => {
    await core.query('UPDATE party_constituencies SET features = $2 WHERE id = $1', [pacId, saved.features]);
    expect((await set({ featureWho: { trend: 'volunteer' } })).statusCode).toBe(200);
    expect((await adm.get(`/v1/m/${mid}/trend`)).statusCode).toBe(403);
    expect((await set({ featureWho: { trend: 'all' } })).statusCode).toBe(200);
    expect((await adm.get(`/v1/m/${mid}/trend`)).statusCode).toBe(200);
  });

  it('TC-FS-4 back On → works again', async () => {
    expect((await set({ features: { messages: true, vsummary: true } })).statusCode).toBe(200);
    const team = (await adm.get(`/v1/m/${mid}/team?status=approved`)).json();
    expect((await adm.get(`/v1/m/${mid}/team/${team[0].membershipId}/summary`)).statusCode).toBe(200);
  });
});
