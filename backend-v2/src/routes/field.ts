/** Routes used by volunteers (scoped to their booths) and by admins (whole AC): booths, voters, tasks, changes. */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { core, inParty, statePool } from '../db/pools.js';
import { requireBooth, requireFeature, requireMembership, type Membership } from '../lib/access.js';
import { applyChange, Patch } from '../lib/changes.js';
import { ApiError, forbidden, notFound } from '../lib/errors.js';
import { Mobile, parse, PartNo, Uuid, VoterId } from '../lib/http.js';
import { currentElectionId } from '../lib/stats.js';
import { VISIBLE } from '../lib/imports.js';
import { normEpic, oldEpicStart } from '../lib/epic.js';
import { DRIVE_NAMES, voterFor, VOTER_SELECT, type VoterRow } from '../lib/voters.js';

const Mid = z.object({ mid: Uuid });

// Patch: see lib/changes.ts

/**
 * spec dec06-fixes I2: what a volunteer's search shows. Every result is view only; voters outside the volunteer's booths
 * show only who they are (no group, help, residence, vote or phone).
 */
function viewFor(m: Membership) {
  return <V extends { booth: number }>(v: V) => {
    if (m.role === 'admin') return v;
    if (m.booths.includes(v.booth)) return { ...v, readOnly: true };
    const { group: _g, needsHelp: _h, residence: _r, votedAt: _v, mobile: _m, phoneAdded: _p, ...rest } = v as V & Record<string, unknown>;
    return { ...rest, readOnly: true };
  };
}

export async function fieldRoutes(app: FastifyInstance) {
  app.get('/v1/m/:mid/booths', async (req) => {
    const { mid } = parse(Mid, req.params);
    const m = await requireMembership(req.userId, mid);
    const pool = await statePool(m.stateCode);
    const r = await pool.query<{ part_no: number; name: string; name_local: string | null; locality: string; locality_local: string | null; address: string | null; address_local: string | null; lat: string | null; lng: string | null; voters_count: number }>(
      `SELECT part_no, name, name_local, locality, locality_local, address, address_local, lat, lng, voters_count FROM booths
        WHERE ac_no = $1 AND deleted_at IS NULL AND ($2::boolean OR part_no = ANY($3::smallint[])) ORDER BY part_no`,
      [m.acNo, m.role === 'admin', m.booths],
    );
    return r.rows.map((b) => ({
      no: b.part_no, name: b.name, village: b.locality, lat: b.lat ? Number(b.lat) : null, lng: b.lng ? Number(b.lng) : null, voters: b.voters_count,
      ...(b.name_local ? { nameLocal: b.name_local } : {}), ...(b.locality_local ? { villageLocal: b.locality_local } : {}),
      ...(b.address ? { address: b.address } : {}), ...(b.address_local ? { addressLocal: b.address_local } : {}),
    }));
  });

  /** Full list of a booth's voters, or only voters changed since `since` (phone cache sync). */
  app.get('/v1/m/:mid/voters', async (req) => {
    const { mid } = parse(Mid, req.params);
    const q = parse(z.object({ booth: PartNo, since: z.string().datetime().optional() }), req.query);
    const m = await requireMembership(req.userId, mid);
    requireBooth(m, q.booth);
    const pool = await statePool(m.stateCode);
    return inParty(pool, m.partyId, async (c) => {
      const el = (await currentElectionId(c)) ?? '00000000-0000-0000-0000-000000000000';
      const params: unknown[] = [m.partyId, el, m.acNo, q.booth];
      let since = '';
      if (q.since) {
        params.push(q.since);
        since = ` AND (c.updated_at > $5 OR pm.marked_at > $5 OR pm.undone_at > $5 OR v.updated_at > $5)`;
      }
      const r = await c.query<VoterRow>(`${VOTER_SELECT} WHERE v.ac_no = $3 AND v.part_no = $4 AND v.${VISIBLE}${since} ORDER BY v.sno`, params);
      return { serverTime: new Date().toISOString(), voters: r.rows.map(voterFor(m.deny)) };
    });
  });

  /** Search across the member's scope by name, EPIC, house number or age. */
  app.get('/v1/m/:mid/search', async (req) => {
    const { mid } = parse(Mid, req.params);
    const q = parse(z.object({
      q: z.string().trim().min(1).max(60).optional(),
      // spec admin-fixes-r1 B1: structured search (EPIC, or name + optional address / age)
      epic: z.string().max(40).transform(normEpic).pipe(z.string().min(4).max(20)).optional(), // spec old-epic B2/B3: spaces, \ → /
      name: z.string().trim().min(3, 'Type at least 3 letters of the name.').max(60).optional(),
      address: z.string().trim().min(1).max(60).optional(),
      age: z.coerce.number().int().min(18).max(125).optional(),
      // spec dec06-fixes I3: admins can search by mobile (10 digits; +91 / spaces / dashes ignored)
      mobile: z.string().transform((x) => x.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '')).pipe(z.string().regex(/^[6-9]\d{9}$/, 'Type a 10-digit mobile number.')).optional(),
    }).refine((x) => !!x.q || !!x.epic || !!x.name || !!x.mobile, { message: 'Type an EPIC number or a name.' }), req.query);
    const m = await requireMembership(req.userId, mid);
    requireFeature(m, 'search'); // spec feature-switches F2 (admin Search voter)
    if (q.mobile && m.role !== 'admin') throw forbidden('admins_only'); // spec dec06-fixes I3
    const pool = await statePool(m.stateCode);
    if (!q.q) {
      return inParty(pool, m.partyId, async (c) => {
        const el = (await currentElectionId(c)) ?? '00000000-0000-0000-0000-000000000000';
        const params: unknown[] = [m.partyId, el, m.acNo]; // spec dec06-fixes I2: whole assembly for everyone
        const conds: string[] = [];
        const add = (v: unknown) => { params.push(v); return `$${params.length}`; };
        if (q.epic) conds.push(`v.epic = ${add(q.epic)}`);
        if (q.mobile) { const mo = add(q.mobile); conds.push(`(c.mobile = ${mo} OR (v.mobile = ${mo} AND c.mobile IS NULL))`); }
        if (q.address) {
          const h = add(q.address);
          const p = add(`%${q.address.replace(/[%_\\]/g, '\\$&')}%`);
          conds.push(`(v.house_no = ${h} OR v.section ILIKE ${p} OR v.section_local ILIKE ${p})`);
        }
        if (q.age) conds.push(`v.age BETWEEN ${add(q.age - 2)} AND ${add(q.age + 2)}`);
        const other = [...conds];
        const otherParams = [...params];
        let order = 'v.part_no, v.sno';
        if (q.name) {
          // spec phones-meetings-search A8: name starts with → a word starts with → contains
          const esc = q.name.replace(/[%_\\]/g, '\\$&');
          const p = add(`%${esc}%`), st = add(`${esc}%`), wd = add(`% ${esc}%`);
          conds.push(`(v.name ILIKE ${p} OR v.name_local ILIKE ${p})`);
          order = `CASE WHEN v.name ILIKE ${st} OR v.name_local ILIKE ${st} THEN 0 WHEN v.name ILIKE ${wd} OR v.name_local ILIKE ${wd} THEN 1 ELSE 2 END, v.part_no, v.sno`;
        }
        // spec dec06-fixes I2: volunteers search the whole assembly, view only (EPIC / name; never by mobile).
        const scope = `v.ac_no = $3 AND v.${VISIBLE}`;
        const r = await c.query<VoterRow>(`${VOTER_SELECT} WHERE ${scope} AND ${conds.join(' AND ')} ORDER BY ${order} LIMIT 51`, params);
        const items = r.rows.slice(0, 50).map(voterFor(m.deny)).map((v) => ({ ...v, mobile: undefined })).map(viewFor(m));
        // A8: few hits for an English name → close spellings (pg_trgm, index voters_name_trgm), marked close.
        if (q.name && items.length < 5 && /^[A-Za-z][A-Za-z .'-]{2,}$/.test(q.name)) {
          await c.query(`SELECT set_config('pg_trgm.word_similarity_threshold', '0.5', true)`);
          const np = [...otherParams, q.name, r.rows.map((x) => x.id)];
          const n = `$${otherParams.length + 1}`;
          const near = await c.query<VoterRow>(
            `${VOTER_SELECT} WHERE ${scope} AND ${[...other, `${n} <% v.name`, `NOT (v.id = ANY($${otherParams.length + 2}::bigint[]))`].join(' AND ')}
             ORDER BY word_similarity(${n}, v.name) DESC, v.part_no, v.sno LIMIT 20`, np);
          return { items: [...items, ...near.rows.map(voterFor(m.deny)).map((v) => ({ ...v, mobile: undefined, close: true })).map(viewFor(m))], more: r.rows.length > 50 };
        }
        return { items, more: r.rows.length > 50 };
      });
    }
    const text = q.q;
    return inParty(pool, m.partyId, async (c) => {
      const el = (await currentElectionId(c)) ?? '00000000-0000-0000-0000-000000000000';
      const params: unknown[] = [m.partyId, el, m.acNo, m.role === 'admin', m.booths];
      const scope = `v.ac_no = $3 AND ($4::boolean OR v.part_no = ANY($5::smallint[])) AND v.${VISIBLE}`;
      let cond: string;
      let order = 'v.part_no, v.sno';
      const oldEpic = oldEpicStart(normEpic(text)); // spec old-epic B3: UP/75/123… searches EPICs
      const named = !/^\d{1,3}$/.test(text) && !/^[A-Za-z]{2,4}\d{3,}/.test(text) && !oldEpic;
      if (/^\d{1,3}$/.test(text)) {
        // house number: exact first, then numbers that start with it (spec phones-meetings-search A8)
        params.push(Number(text), text, `${text}%`);
        cond = `(v.age = $6 OR v.house_no = $7 OR v.house_no LIKE $8)`;
        order = `(v.house_no = $7) DESC, v.part_no, v.sno`;
      } else if (/^[A-Za-z]{2,4}\d{3,}/.test(text)) { params.push(text.toUpperCase() + '%'); cond = `v.epic LIKE $6`; }
      else if (oldEpic) { params.push(normEpic(text) + '%'); cond = `v.epic LIKE $6`; } // only letters, digits and / reach here
      else {
        // L3: English or regional name, or relative's name. A8: name starts with → a word starts with → relative → contains.
        const esc = text.replace(/[%_\\]/g, '\\$&');
        params.push(`%${esc}%`, `${esc}%`, `% ${esc}%`);
        cond = `(v.name ILIKE $6 OR v.name_local ILIKE $6 OR v.relative_name ILIKE $6 OR v.relative_name_local ILIKE $6)`;
        order = `CASE WHEN v.name ILIKE $7 OR v.name_local ILIKE $7 THEN 0 WHEN v.name ILIKE $8 OR v.name_local ILIKE $8 THEN 1
                      WHEN v.relative_name ILIKE $7 OR v.relative_name_local ILIKE $7 OR v.relative_name ILIKE $8 OR v.relative_name_local ILIKE $8 THEN 2
                      ELSE 3 END, v.part_no, v.sno`;
      }
      const r = await c.query<VoterRow>(`${VOTER_SELECT} WHERE ${scope} AND ${cond} ORDER BY ${order} LIMIT 100`, params);
      const out = r.rows.map(voterFor(m.deny));
      // A8: few or no hits for an English name → add close spellings (pg_trgm, index voters_name_trgm), marked close.
      if (named && out.length < 5 && /^[A-Za-z][A-Za-z .'-]{2,}$/.test(text)) {
        await c.query(`SELECT set_config('pg_trgm.word_similarity_threshold', '0.5', true)`);
        const near = await c.query<VoterRow>(
          `${VOTER_SELECT} WHERE ${scope} AND $6 <% v.name AND NOT (v.id = ANY($7::bigint[]))
           ORDER BY word_similarity($6, v.name) DESC, v.part_no, v.sno LIMIT 20`,
          [...params.slice(0, 5), text, r.rows.map((x) => x.id)]);
        return [...out, ...near.rows.map(voterFor(m.deny)).map((v) => ({ ...v, close: true }))];
      }
      return out;
    });
  });

  app.get('/v1/m/:mid/tasks', async (req) => {
    const { mid } = parse(Mid, req.params);
    const m = await requireMembership(req.userId, mid);
    if (!m.features.tasks) return []; // C3: tasks off → no tasks (Home still works)
    const pool = await statePool(m.stateCode);
    return inParty(pool, m.partyId, async (c) => {
      const r = await c.query<{ id: string; kind: string; custom_name: string | null; segment: Record<string, unknown>; starts_on: string; ends_on: string; scope: string; assign: string; progress_mode: string; parts: number[] | null; assigned: boolean }>(
        `SELECT d.id, d.kind, d.custom_name, d.segment, to_char(d.starts_on, 'YYYY-MM-DD') AS starts_on, to_char(d.ends_on, 'YYYY-MM-DD') AS ends_on, d.scope, d.assign, d.progress_mode,
                (SELECT array_agg(DISTINCT b.part_no) FROM drive_scope s
                   LEFT JOIN zone_booths zb ON zb.zone_id = s.zone_id
                   JOIN booths b ON b.id = COALESCE(s.booth_id, zb.booth_id)
                  WHERE s.drive_id = d.id) AS parts,
                EXISTS (SELECT 1 FROM drive_assignees a WHERE a.drive_id = d.id AND a.user_id = $3) AS assigned
           FROM drives d
          WHERE d.party_id = $1 AND d.ac_no = $2 AND d.deleted_at IS NULL AND d.ends_on >= current_date - 30
          ORDER BY d.ends_on`,
        [m.partyId, m.acNo, m.userId],
      );
      const out = [];
      for (const d of r.rows) {
        if (d.assign === 'selected' && !d.assigned && m.role !== 'admin') continue;
        const scopeParts = d.scope === 'all' ? null : d.parts ?? [];
        const booths = m.role === 'admin' ? scopeParts ?? [] : m.booths.filter((b) => !scopeParts || scopeParts.includes(b));
        if (m.role !== 'admin' && booths.length === 0) continue;
        // spec task-visits V2: which of this person's voters are already done for this task (visits tasks only)
        const visits = d.progress_mode === 'visits';
        const visited = visits
          ? (await c.query<{ voter_id: string }>('SELECT voter_id::text FROM drive_visits WHERE drive_id = $1 AND part_no = ANY($2::smallint[])', [d.id, booths])).rows.map((x) => x.voter_id)
          : undefined;
        out.push({ id: d.id, kind: d.kind, name: d.kind === 'other' ? d.custom_name ?? 'Other' : DRIVE_NAMES[d.kind], booths, criteria: d.segment, startDate: d.starts_on, dueDate: d.ends_on,
          mode: visits ? 'visits' : 'contacts', ...(visited ? { visited } : {}) });
      }
      return out;
    });
  });

  /** One change to one voter. Idempotent on opId (the phone may resend after a network drop). */
  app.post('/v1/m/:mid/voters/:voterId/changes', async (req) => {
    const { mid, voterId } = parse(z.object({ mid: Uuid, voterId: VoterId }), req.params);
    const b = parse(z.object({ opId: Uuid, clientAt: z.string().datetime().optional(), patch: Patch }), req.body);
    const m = await requireMembership(req.userId, mid);
    const pool = await statePool(m.stateCode);
    return inParty(pool, m.partyId, async (c) => {
      const el = await currentElectionId(c);
      await applyChange(c, m, el, { opId: b.opId, voterId, clientAt: b.clientAt, patch: b.patch });
      const r = await c.query<VoterRow>(`${VOTER_SELECT} WHERE v.ac_no = $3 AND v.id = $4`, [m.partyId, el ?? '00000000-0000-0000-0000-000000000000', m.acNo, voterId]);
      return voterFor(m.deny)(r.rows[0]);
    });
  });

  /**
   * S4 batch sync: up to 100 queued changes, applied in order in one transaction.
   * A permanent problem with one change is reported for that change only (S5); the others still apply.
   * `unsent` = changes still waiting on the phone after this batch (S9 admin view).
   */
  app.post('/v1/m/:mid/changes/batch', async (req) => {
    const { mid } = parse(Mid, req.params);
    const b = parse(z.object({
      ops: z.array(z.object({ opId: Uuid, voterId: VoterId, clientAt: z.string().datetime().optional(), patch: z.unknown() })).min(1).max(100),
      unsent: z.number().int().min(0).max(1_000_000).optional(),
    }), req.body);
    const m = await requireMembership(req.userId, mid);
    const pool = await statePool(m.stateCode);
    const results = await inParty(pool, m.partyId, async (c) => {
      const el = await currentElectionId(c);
      const out: { opId: string; status: 'ok' | 'duplicate' | 'error'; code?: string; message?: string }[] = [];
      for (const op of b.ops) {
        const patch = Patch.safeParse(op.patch);
        if (!patch.success) { out.push({ opId: op.opId, status: 'error', code: 'invalid', message: patch.error.issues[0]?.message ?? 'Invalid change' }); continue; }
        await c.query('SAVEPOINT op');
        try {
          const r = await applyChange(c, m, el, { opId: op.opId, voterId: op.voterId, clientAt: op.clientAt, patch: patch.data });
          await c.query('RELEASE SAVEPOINT op');
          out.push({ opId: op.opId, status: r.status });
        } catch (e) {
          await c.query('ROLLBACK TO SAVEPOINT op');
          if (e instanceof ApiError && e.status < 500) out.push({ opId: op.opId, status: 'error', code: e.code, message: e.message });
          else throw e; // unexpected: fail the whole batch, the phone keeps everything and retries
        }
      }
      return out;
    });
    await core.query('UPDATE memberships SET last_sync_at = now(), unsent = $2 WHERE id = $1', [m.id, b.unsent ?? 0]);
    return { results };
  });

  /** Branding for the voter slip and app header (any approved member). */
  app.get('/v1/m/:mid/branding', async (req) => {
    const { mid } = parse(Mid, req.params);
    const m = await requireMembership(req.userId, mid);
    requireFeature(m, 'slip');
    const r = await core.query<{ app_name: string | null; candidate_name: string | null; ballot_no: number | null; brand_colour: string | null }>(
      'SELECT app_name, candidate_name, ballot_no, brand_colour FROM party_constituencies WHERE id = $1', [m.partyAcId]);
    const pool = await statePool(m.stateCode);
    const el = await pool.query<{ name: string; poll_date: string }>(
      `SELECT name, to_char(poll_date, 'YYYY-MM-DD') AS poll_date FROM elections WHERE status IN ('polling','upcoming') ORDER BY (status = 'polling') DESC, poll_date LIMIT 1`);
    const b = r.rows[0];
    return {
      candidatePhotoUrl: m.look.candidatePhotoUrl, slogan: m.look.slogan, logoUrl: m.look.logoUrl, slipShareText: m.look.slipShareText,
      partyName: m.partyName, appName: b.app_name, candidateName: b.candidate_name, ballotNo: b.ballot_no, brandColour: b.brand_colour,
      electionName: el.rows[0]?.name ?? null, pollDate: el.rows[0]?.poll_date ?? null,
    };
  });

  /** A volunteer at the booth sets its location once (GPS). */
  app.put('/v1/m/:mid/booths/:no/location', async (req) => {
    const { mid, no } = parse(z.object({ mid: Uuid, no: PartNo }), req.params);
    const b = parse(z.object({ lat: z.number().min(6).max(38), lng: z.number().min(68).max(98) }), req.body);
    const m = await requireMembership(req.userId, mid);
    // Admins fix booth locations from the polling-day page (spec polling-day S2). Volunteers never set them
    // (spec easy-redesign V4, owner 2026-11-25: locations come with the data).
    if (m.role !== 'admin') throw new ApiError(403, 'admin_only', 'Booth locations are set by your admin.');
    requireBooth(m, no);
    const pool = await statePool(m.stateCode);
    const r = await pool.query(`UPDATE booths SET lat = $3, lng = $4, location_source = $6, location_set_by = $5, updated_at = now() WHERE ac_no = $1 AND part_no = $2 AND deleted_at IS NULL`,
      [m.acNo, no, b.lat, b.lng, m.userId, m.role === 'admin' ? 'edited' : 'gps']);
    if (!r.rowCount) throw notFound();
    return { ok: true };
  });

}
