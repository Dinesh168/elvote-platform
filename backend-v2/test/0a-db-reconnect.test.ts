/** TC-DR-1/2 (docs/test-cases/db-reconnect.md): the API survives the database dropping its idle connections. */
import pg from 'pg';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { env, superUrl } from '../src/config.js';
import { closeAll, core, makePool } from '../src/db/pools.js';

afterAll(async () => { await closeAll(); });

describe('R1 dropped database connections', () => {
  it('TC-DR-1 an error on an idle connection is logged, not thrown', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const p = makePool('postgres://nobody@127.0.0.1:1/none');
    const e = Object.assign(new Error('terminating connection due to administrator command'), { code: '57P01' });
    expect(() => p.emit('error', e)).not.toThrow();
    expect(() => core.emit('error', e)).not.toThrow();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('57P01'));
    warn.mockRestore();
    await p.end();
  });

  it('TC-DR-2 after the server kills an idle connection, the next query still works', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const pid = (await core.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')).rows[0].pid; // now idle in the pool
    const admin = new pg.Client({ connectionString: superUrl((process.env.DB_PREFIX ?? '') + env.CORE_DB) });
    await admin.connect();
    try {
      await admin.query('SELECT pg_terminate_backend($1)', [pid]); // what a database restart does to idle connections
    } finally {
      await admin.end();
    }
    await new Promise((r) => setTimeout(r, 300));
    expect((await core.query<{ ok: number }>('SELECT 1 AS ok')).rows[0].ok).toBe(1);
    warn.mockRestore();
  });
});
