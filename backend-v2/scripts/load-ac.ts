/**
 * Operator command: load one assembly's roll + past results through the SAME code as the super-admin upload
 * (stageImport → mergeImport, parseResultsCsv → saveResults). Used for AC 50 Rupnagar real data (spec ac50-real-load).
 * Prints counts only — never voter rows.
 * Usage: DB_PREFIX=demo_ npx tsx scripts/load-ac.ts --state PB --ac 50 --name Rupnagar --roll roll.csv [--results res.csv] [--expect-db demo_elvote_pb]
 */
import { readFileSync } from 'node:fs';
import { core, statePool } from '../src/db/pools.js';
import { heldRows, mergeImport, stageImport } from '../src/lib/imports.js';
import { parseResultsCsv, saveResults } from '../src/lib/pastResults.js';

const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const state = arg('state')!, ac = Number(arg('ac')), roll = arg('roll'), results = arg('results'), expectDb = arg('expect-db');
if (!state || !ac || !roll) { console.error('Usage: --state PB --ac 50 --name X --roll file.csv [--results file.csv] [--expect-db name]'); process.exit(2); }

const pool = await statePool(state);
const db = (await pool.query<{ d: string }>('SELECT current_database() AS d')).rows[0].d;
const coreDb = (await core.query<{ d: string }>('SELECT current_database() AS d')).rows[0].d;
console.log(`target: core=${coreDb} state=${db}`);
if (expectDb && db !== expectDb) { console.error(`ABORT: state DB is ${db}, expected ${expectDb}`); process.exit(3); }

const admin = (await core.query<{ user_id: string }>('SELECT user_id FROM platform_admins WHERE revoked_at IS NULL ORDER BY created_at LIMIT 1')).rows[0]?.user_id;
if (!admin) { console.error('ABORT: no super-admin'); process.exit(3); }

const jobId = await stageImport({ stateCode: state, acNo: ac, acName: arg('name'), rollKind: 'final', fileName: roll.split('/').pop()!, buf: readFileSync(roll), userId: admin });
const job = (await pool.query('SELECT status, rows_total, rows_ok, rows_failed, message, summary FROM import_jobs WHERE id = $1', [jobId])).rows[0];
console.log('staged', JSON.stringify({ status: job.status, total: job.rows_total, ok: job.rows_ok, failed: job.rows_failed, message: job.message }));
const errs = await pool.query('SELECT error, count(*)::int n FROM import_staging WHERE job_id = $1 AND error IS NOT NULL GROUP BY 1', [jobId]);
console.log('row errors', JSON.stringify(errs.rows));
const held = await heldRows(pool, jobId);
console.log('held (EPIC already in another AC)', Array.isArray(held) ? held.length : held);
if (job.status !== 'ready') { console.error('ABORT: upload not ready'); process.exit(4); }
if (Array.isArray(held) && held.length) { console.error('ABORT: held rows need a decision'); process.exit(4); }

await mergeImport(state, jobId);
const done = (await pool.query('SELECT status, message FROM import_jobs WHERE id = $1', [jobId])).rows[0];
console.log('merge', JSON.stringify(done));
if (done.status !== 'done') process.exit(5);

if (results) {
  const parsed = parseResultsCsv(readFileSync(results, 'utf8'));
  await saveResults(pool, parsed.rows, admin, false);
  console.log('results saved', parsed.rows.length, 'parties', parsed.parties.join(','));
}
await pool.end(); await core.end();
process.exit(0);
