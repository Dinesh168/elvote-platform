/**
 * Operator command (spec old-epic O1/O2): after `load-ac.ts`, finish a freshly loaded assembly and give a party team to its admin.
 *  1. assembly details (Hindi name, district, reservation) and booth area / block from --extras (JSON made by the converter);
 *     only fills empty values, every booth of the assembly must be in the file;
 *  2. team = party × assembly through createCustomer (same code as the super-admin screen), candidate name;
 *  3. admin by email, same steps as POST /v1/admin/admins (user by email, approved admin membership, audit admin.add).
 * Prints counts only. Usage:
 *   DB_PREFIX=demo_ npx tsx scripts/setup-team.ts --state UP --ac 75 --party BJP --candidate "Anil Parashar"
 *     --admin-email anil.admin@gmail.com --admin-name "Anil Parashar" --extras booth-extras.json --expect-db demo_elvote_up
 *     [--vol-email bjp75+vol@gmail.com --vol-name "BJP 75 Volunteer" --vol-booths 1] [--recount]
 */
import { readFileSync } from 'node:fs';
import { core, inParty, statePool } from '../src/db/pools.js';
import { audit, checkLimit } from '../src/lib/access.js';
import { checkBoothsExist, setBooths } from '../src/lib/boothAssign.js';
import { assertOneRole } from '../src/lib/roles.js';
import { createCustomer } from '../src/lib/scopes.js';
import { processDirty } from '../src/lib/stats.js';

const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const state = arg('state'), ac = Number(arg('ac')), partyShort = arg('party'), candidate = arg('candidate');
const email = arg('admin-email')?.trim().toLowerCase(), adminName = arg('admin-name')?.trim(), extrasFile = arg('extras'), expectDb = arg('expect-db');
if (!state || !ac || !partyShort || !email || !adminName || !extrasFile || !expectDb) {
  console.error('Usage: --state UP --ac 75 --party BJP --candidate "Name" --admin-email x@y --admin-name "Name" --extras file.json --expect-db db');
  process.exit(2);
}
type Extras = { assembly: { name_local: string; district_code: string; district: string; district_local: string; reserved: string };
  booths: Record<string, { area: string | null; area_local: string | null; block: string | null; block_local: string | null }> };
const extras = JSON.parse(readFileSync(extrasFile, 'utf8')) as Extras;

const pool = await statePool(state);
const db = (await pool.query<{ d: string }>('SELECT current_database() AS d')).rows[0].d;
const coreDb = (await core.query<{ d: string }>('SELECT current_database() AS d')).rows[0].d;
console.log(`target: core=${coreDb} state=${db}`);
if (db !== expectDb) { console.error(`ABORT: state DB is ${db}, expected ${expectDb}`); process.exit(3); }
const actor = (await core.query<{ user_id: string }>('SELECT user_id FROM platform_admins WHERE revoked_at IS NULL ORDER BY created_at LIMIT 1')).rows[0]?.user_id;
if (!actor) { console.error('ABORT: no super-admin'); process.exit(3); }
const party = await core.query<{ id: string }>('SELECT id FROM parties WHERE short_name = $1 AND deleted_at IS NULL', [partyShort]);
if (party.rowCount !== 1) { console.error(`ABORT: party ${partyShort} found ${party.rowCount} times`); process.exit(3); }
const partyId = party.rows[0].id;

// 1. Assembly + booths (one transaction; refuses if the booth list differs or a value is already set differently).
const c = await pool.connect();
try {
  await c.query('BEGIN');
  const a = extras.assembly;
  const asm = await c.query('SELECT name_local, district_code, reserved FROM assembly_constituencies WHERE ac_no = $1', [ac]);
  if (asm.rowCount !== 1) throw new Error(`assembly ${ac} not loaded`);
  await c.query('INSERT INTO districts (code, name, name_local) VALUES ($1,$2,$3) ON CONFLICT (code) DO NOTHING', [a.district_code, a.district, a.district_local]);
  await c.query(`UPDATE assembly_constituencies SET name_local = COALESCE(name_local, $2), district_code = COALESCE(district_code, $3), reserved = COALESCE(reserved, $4)
                  WHERE ac_no = $1`, [ac, a.name_local, a.district_code, a.reserved]);
  const booths = await c.query<{ part_no: number; area: string | null; area_local: string | null; block: string | null; block_local: string | null }>(
    'SELECT part_no, area, area_local, block, block_local FROM booths WHERE ac_no = $1 AND deleted_at IS NULL ORDER BY part_no', [ac]);
  const want = Object.keys(extras.booths).map(Number).sort((x, y) => x - y);
  if (JSON.stringify(booths.rows.map((b) => b.part_no)) !== JSON.stringify(want)) throw new Error(`booths in DB (${booths.rowCount}) ≠ booths in extras (${want.length})`);
  let changed = 0;
  for (const b of booths.rows) {
    const e = extras.booths[String(b.part_no)];
    for (const k of ['area', 'area_local', 'block', 'block_local'] as const) {
      if (b[k] != null && e[k] != null && b[k] !== e[k]) throw new Error(`booth ${b.part_no}: ${k} already set to a different value`);
    }
    const r = await c.query(`UPDATE booths SET area = COALESCE(area, $3), area_local = COALESCE(area_local, $4), block = COALESCE(block, $5),
                                    block_local = COALESCE(block_local, $6), updated_at = now()
                              WHERE ac_no = $1 AND part_no = $2 AND deleted_at IS NULL
                                AND (area IS DISTINCT FROM COALESCE(area, $3) OR area_local IS DISTINCT FROM COALESCE(area_local, $4)
                                  OR block IS DISTINCT FROM COALESCE(block, $5) OR block_local IS DISTINCT FROM COALESCE(block_local, $6))`,
    [ac, b.part_no, e.area, e.area_local, e.block, e.block_local]);
    changed += r.rowCount ?? 0;
  }
  await c.query('COMMIT');
  console.log(`assembly ${ac}: details set; booths ${booths.rowCount}, booths updated ${changed}`);
} catch (e) {
  await c.query('ROLLBACK');
  console.error('ABORT (rolled back):', (e as Error).message);
  process.exit(4);
} finally {
  c.release();
}

// 2. Team.
let pcId = (await core.query<{ id: string }>('SELECT id FROM party_constituencies WHERE party_id = $1 AND state_code = $2 AND ac_no = $3 AND deleted_at IS NULL',
  [partyId, state, ac])).rows[0]?.id;
if (!pcId) { pcId = await createCustomer(actor, partyId, state, ac, 10); console.log('team created'); } else console.log('team already exists');
if (candidate) {
  await core.query('UPDATE party_constituencies SET candidate_name = $2, updated_at = now() WHERE id = $1 AND candidate_name IS DISTINCT FROM $2', [pcId, candidate]);
  await audit({ actor, role: 'super_admin', action: 'customer.update', partyId, stateCode: state, acNo: ac, entity: 'party_ac', entityId: pcId, details: { fields: ['candidateName'] } });
}

// 3. Admin (same as POST /v1/admin/admins with an email).
const found = await core.query<{ id: string }>('SELECT id FROM users WHERE lower(email) = $1 AND deleted_at IS NULL', [email]);
const userId = found.rowCount
  ? found.rows[0].id
  : (await core.query<{ id: string }>('INSERT INTO users (email, name) VALUES ($1,$2) RETURNING id', [email, adminName])).rows[0].id;
if (found.rowCount) await core.query(`UPDATE users SET name = CASE WHEN name = '' THEN $2 ELSE name END, updated_at = now() WHERE id = $1`, [userId, adminName]);
const existing = await core.query(`SELECT 1 FROM memberships WHERE user_id = $1 AND party_constituency_id = $2 AND role = 'admin' AND status = 'approved'`, [userId, pcId]);
if (!existing.rowCount) {
  await checkLimit(pcId, 'admin');
  await core.query(
    `INSERT INTO memberships (user_id, party_constituency_id, role, status, decided_by, decided_at) VALUES ($1,$2,'admin','approved',$3, now())
     ON CONFLICT (user_id, party_constituency_id) DO UPDATE SET role = 'admin', status = 'approved', decided_by = $3, decided_at = now(), updated_at = now()`,
    [userId, pcId, actor]);
  await audit({ actor, role: 'super_admin', action: 'admin.add', partyId, stateCode: state, acNo: ac, entity: 'user', entityId: userId });
  console.log(`admin added (${found.rowCount ? 'existing' : 'new'} user)`);
} else console.log('admin already there');

// 4. Optional volunteer (same steps as POST /v1/admin/volunteers: one role per account, limit, booths with history, audit).
const volEmail = arg('vol-email')?.trim().toLowerCase(), volName = arg('vol-name')?.trim();
if (volEmail && volName) {
  const booths = (arg('vol-booths') ?? '1').split(',').map(Number);
  await checkBoothsExist(state, ac, booths);
  const vf = await core.query<{ id: string }>('SELECT id FROM users WHERE lower(email) = $1 AND deleted_at IS NULL', [volEmail]);
  const volId = vf.rowCount ? vf.rows[0].id : (await core.query<{ id: string }>('INSERT INTO users (email, name) VALUES ($1,$2) RETURNING id', [volEmail, volName])).rows[0].id;
  await assertOneRole(volId, 'volunteer');
  const cur = await core.query<{ id: string; status: string }>('SELECT id, status FROM memberships WHERE user_id = $1 AND party_constituency_id = $2', [volId, pcId]);
  if (cur.rows[0]?.status !== 'approved') await checkLimit(pcId, 'volunteer', cur.rows[0]?.id);
  const m = await core.query<{ id: string }>(
    `INSERT INTO memberships (user_id, party_constituency_id, role, status, source, decided_by, decided_at) VALUES ($1,$2,'volunteer','approved','direct',$3, now())
     ON CONFLICT (user_id, party_constituency_id) DO UPDATE SET role = 'volunteer', status = 'approved', reject_reason = NULL, decided_by = $3, decided_at = now(), updated_at = now()
     RETURNING id`, [volId, pcId, actor]);
  await setBooths(m.rows[0].id, booths, actor);
  await audit({ actor, role: 'super_admin', action: 'volunteer.add', partyId, stateCode: state, acNo: ac, entity: 'membership', entityId: m.rows[0].id, details: { booths } });
  console.log(`volunteer added (${vf.rowCount ? 'existing' : 'new'} user), booths ${booths.join(',')}`);
}

if (process.argv.includes('--recount')) {
  let n = 0;
  for (let k; (k = await processDirty(500)); ) n += k;
  console.log('booth counters recomputed:', n);
}
const zones = await inParty(pool, partyId, async (x) => (await x.query('SELECT count(*)::int n FROM zones WHERE party_id = $1 AND ac_no = $2', [partyId, ac])).rows[0].n);
console.log(`team ${pcId}: zones ${zones}`);
await pool.end(); await core.end();
process.exit(0);
