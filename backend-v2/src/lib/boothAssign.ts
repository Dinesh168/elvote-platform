/**
 * The one place that changes a person's booths (spec admin-booths AB1, AB11, AB14, AB16). Every path (admin Team page,
 * super-admin team page and Users page, approve, add volunteer, remove member) goes through here, so the booth
 * history (from / to) and the before / after / added / removed in the log are always right.
 */
import { unitOf } from '../config.js';
import { core, inTx, statePool } from '../db/pools.js';
import { conflict, invalid } from './errors.js';

/** AB1 / D1: offline work made while the booth was still theirs is accepted up to this many days after removal. */
export const GRACE_DAYS = 14;
/** AB14 / D2: an admin gives a volunteer at most this many booths (the super-admin has no limit, SB7). */
export const ADMIN_MAX_BOOTHS = 50;

const sorted = (x: number[]) => [...new Set(x)].sort((a, b) => a - b);

/** AB14: only booths that exist (not deleted) in the assembly. */
export async function checkBoothsExist(stateCode: string, acNo: number, booths: number[]) {
  const pool = await statePool(stateCode);
  const ok = await pool.query('SELECT part_no FROM booths WHERE ac_no = $1 AND part_no = ANY($2::smallint[]) AND deleted_at IS NULL', [acNo, booths]);
  if (ok.rowCount !== new Set(booths).size) throw invalid('booth_invalid', boothsMissingText(stateCode));
}

/** spec ward-relation W3: the message names the state's unit. */
export const boothsMissingText = (stateCode: string) => `Some booth numbers are not in this ${unitOf(stateCode) === 'ward' ? 'ward' : 'assembly'}.`;

export interface BoothChange { before: number[]; after: number[]; added: number[]; removed: number[] }

/**
 * Replaces a membership's booths (all of them become approved). `before` (AB16): the list the editor started from;
 * when it no longer matches, nothing changes (409 booths_changed). Serialised per membership (row lock).
 */
export async function setBooths(membershipId: string, booths: number[], by: string | null, opts: { before?: number[] } = {}): Promise<BoothChange> {
  return inTx(core, async (c) => {
    const m = await c.query<{ since: Date }>('SELECT COALESCE(decided_at, created_at) AS since FROM memberships WHERE id = $1 FOR UPDATE', [membershipId]);
    const since = m.rows[0]?.since ?? new Date();
    const rows = (await c.query<{ part_no: number; requested: boolean }>('SELECT part_no, requested FROM membership_booths WHERE membership_id = $1', [membershipId])).rows;
    const cur = sorted(rows.map((r) => r.part_no));
    if (opts.before && sorted(opts.before).join(',') !== cur.join(',')) {
      throw conflict('booths_changed', 'Someone else changed these booths. Close and open again.', { booths: cur });
    }
    const after = sorted(booths);
    const held = sorted(rows.filter((r) => !r.requested).map((r) => r.part_no));
    const added = after.filter((n) => !held.includes(n));
    const removed = held.filter((n) => !after.includes(n));
    const drop = cur.filter((n) => !after.includes(n));
    if (drop.length) await c.query('DELETE FROM membership_booths WHERE membership_id = $1 AND part_no = ANY($2::smallint[])', [membershipId, drop]);
    await c.query('UPDATE membership_booths SET requested = false, approved_by = $2 WHERE membership_id = $1 AND requested', [membershipId, by]);
    for (const no of after.filter((n) => !cur.includes(n))) {
      await c.query('INSERT INTO membership_booths (membership_id, part_no, approved_by) VALUES ($1,$2,$3)', [membershipId, no, by]);
    }
    await closeHistory(c, membershipId, removed, by, since);
    for (const no of after) {
      await c.query(
        `INSERT INTO membership_booth_history (membership_id, part_no, added_by) SELECT $1, $2, $3
          WHERE NOT EXISTS (SELECT 1 FROM membership_booth_history WHERE membership_id = $1 AND part_no = $2 AND to_at IS NULL)`,
        [membershipId, no, by]);
    }
    return { before: cur, after, added, removed };
  });
}

/** Removing a person from a team: every booth they hold ends now (history kept), then the booth rows go. */
export async function clearBooths(membershipId: string, by: string | null): Promise<number[]> {
  return inTx(core, async (c) => {
    const m = await c.query<{ since: Date }>('SELECT COALESCE(decided_at, created_at) AS since FROM memberships WHERE id = $1 FOR UPDATE', [membershipId]);
    const held = (await c.query<{ part_no: number }>('SELECT part_no FROM membership_booths WHERE membership_id = $1 AND NOT requested', [membershipId])).rows.map((r) => r.part_no);
    await closeHistory(c, membershipId, held, by, m.rows[0]?.since ?? new Date());
    await c.query('DELETE FROM membership_booths WHERE membership_id = $1', [membershipId]);
    return sorted(held);
  });
}

async function closeHistory(c: import('pg').PoolClient, membershipId: string, parts: number[], by: string | null, since: Date) {
  for (const no of parts) {
    const r = await c.query('UPDATE membership_booth_history SET to_at = now(), removed_by = $3 WHERE membership_id = $1 AND part_no = $2 AND to_at IS NULL', [membershipId, no, by]);
    // Held from before the history existed (no open row): record the period from the membership's decision until now.
    if (!r.rowCount) {
      await c.query('INSERT INTO membership_booth_history (membership_id, part_no, from_at, to_at, removed_by) VALUES ($1,$2,LEAST($3::timestamptz, now()),now(),$4)', [membershipId, no, since, by]);
    }
  }
}

/** AB1: did this membership hold the booth at `at` (phone time), in a period that ended at most GRACE_DAYS ago? */
export async function heldAt(membershipId: string, partNo: number, at: Date): Promise<boolean> {
  const r = await core.query(
    `SELECT 1 FROM membership_booth_history
      WHERE membership_id = $1 AND part_no = $2 AND from_at <= $3 AND to_at IS NOT NULL AND to_at > $3
        AND to_at > now() - make_interval(days => $4) LIMIT 1`,
    [membershipId, partNo, at.toISOString(), GRACE_DAYS]);
  return !!r.rowCount;
}
