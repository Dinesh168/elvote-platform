/**
 * Booth issues (spec docs/specs/issues.md). Scope is always the caller's team (party · assembly, `party_ac_id`) under
 * party RLS; volunteers are further limited to their own booths. Ids from other teams answer 404.
 */
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { core, inParty, statePool } from '../db/pools.js';
import { audit, effectiveFeatures, requireMembership, type Membership } from '../lib/access.js';
import { ApiError, conflict, forbidden, notFound, tooMany } from '../lib/errors.js';
import { parse, PartNo, Uuid } from '../lib/http.js';

export const ISSUE_CATEGORIES = ['road', 'water', 'electricity', 'sanitation', 'health', 'welfare', 'other'] as const;
export const ISSUE_STATUSES = ['open', 'in_progress', 'resolved'] as const;
const DAILY_LIMIT = 200;

const Mid = z.object({ mid: Uuid });
const MidId = z.object({ mid: Uuid, id: Uuid });
const Title = z.string().trim().min(3, 'Write at least 3 letters.').max(120);
const Details = z.string().trim().max(1000);

type Row = {
  id: string; part_no: number; category: string; title: string; details: string | null; status: string;
  created_by: string; created_role: string; created_at: Date; updated_at: Date; updated_by: string | null; updated_role: string | null;
  resolved_at: Date | null; cursor: string;
};
const COLS = `id, part_no, category, title, details, status, created_by, created_role, created_at, updated_at, updated_by, updated_role, resolved_at,
              created_at::text || '_' || id::text AS cursor`;

const role = (m: Membership): 'volunteer' | 'admin' | 'super_admin' => (m.asSuperAdmin ? 'super_admin' : m.role);

/** Membership + feature + "has a booth" checks shared by every issue route. */
async function member(userId: string, mid: string): Promise<Membership> {
  const m = await requireMembership(userId, mid);
  if (!effectiveFeatures(m).issues) throw new ApiError(403, 'feature_off', 'This feature is not part of your plan.');
  if (m.role !== 'admin' && m.booths.length === 0) throw new ApiError(403, 'no_booth', 'You have no booth yet. Ask your admin.');
  return m;
}
const isAdmin = (m: Membership) => m.role === 'admin';
const ownBooth = (m: Membership, part: number) => {
  if (!isAdmin(m) && !m.booths.includes(part)) throw forbidden('booth_forbidden');
};

async function names(ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const r = await core.query<{ id: string; name: string | null }>('SELECT id, name FROM users WHERE id = ANY($1::uuid[])', [ids]);
  return new Map(r.rows.map((u) => [u.id, u.name ?? '']));
}

function out(m: Membership, r: Row, who: Map<string, string>) {
  return {
    id: r.id, booth: r.part_no, category: r.category, title: r.title, details: r.details, status: r.status,
    createdBy: { id: r.created_by, name: who.get(r.created_by) ?? '', role: r.created_role },
    mine: r.created_by === m.userId,
    // spec booth-issues-events-colours A3: who last changed it
    updatedBy: r.updated_by && r.updated_role ? { id: r.updated_by, name: who.get(r.updated_by) ?? '', role: r.updated_role } : null,
    createdAt: r.created_at.toISOString(), updatedAt: r.updated_at.toISOString(), resolvedAt: r.resolved_at ? r.resolved_at.toISOString() : null,
  };
}

/**
 * What a member may see ($a = is admin, $b = their booths): admins the whole team; volunteers only issues reported by
 * volunteers in their own booths (spec phones-meetings-search A6: an admin's issues are hidden from volunteers).
 */
const VISIBLE = (a: string, b: string) => `(${a}::boolean OR (part_no = ANY(${b}::smallint[]) AND created_role = 'volunteer'))`;

/** One visible issue of this team, or 404. */
async function load(c: pg.PoolClient, m: Membership, id: string, lock = false): Promise<Row> {
  const r = await c.query<Row>(
    `SELECT ${COLS} FROM issues
      WHERE id = $1 AND party_ac_id = $2 AND deleted_at IS NULL AND ${VISIBLE('$3', '$4')}${lock ? ' FOR UPDATE' : ''}`,
    [id, m.partyAcId, isAdmin(m), m.booths],
  );
  if (!r.rows[0]) throw notFound();
  return r.rows[0];
}

const log = (m: Membership, action: string, id: string, details?: Record<string, unknown>) =>
  audit({ actor: m.userId, role: role(m), action, partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo, entity: 'issue', entityId: id, details });

export async function issueRoutes(app: FastifyInstance) {
  app.get('/v1/m/:mid/issues', async (req) => {
    const { mid } = parse(Mid, req.params);
    const q = parse(z.object({
      booth: PartNo.optional(),
      status: z.enum(ISSUE_STATUSES).optional(),
      category: z.enum(ISSUE_CATEGORIES).optional(),
      before: z.string().regex(/^[0-9:+.\- ]{19,40}_[0-9a-f-]{36}$/).optional(),
      limit: z.coerce.number().int().min(1).max(50).default(50),
    }), req.query);
    const m = await member(req.userId, mid);
    if (q.booth !== undefined) ownBooth(m, q.booth);
    const pool = await statePool(m.stateCode);
    return inParty(pool, m.partyId, async (c) => {
      const scope = `party_ac_id = $1 AND deleted_at IS NULL AND ${VISIBLE('$2', '$3')}`;
      const base: unknown[] = [m.partyAcId, isAdmin(m), m.booths];
      const params = [...base];
      const conds = [scope];
      const add = (v: unknown) => { params.push(v); return `$${params.length}`; };
      if (q.booth !== undefined) conds.push(`part_no = ${add(q.booth)}`);
      if (q.status) conds.push(`status = ${add(q.status)}`);
      if (q.category) conds.push(`category = ${add(q.category)}`);
      if (q.before) {
        const i = q.before.lastIndexOf('_');
        conds.push(`(created_at, id) < (${add(q.before.slice(0, i))}::timestamptz, ${add(q.before.slice(i + 1))}::uuid)`);
      }
      const lim = add(q.limit + 1);
      const r = await c.query<Row>(`SELECT ${COLS} FROM issues WHERE ${conds.join(' AND ')} ORDER BY created_at DESC, id DESC LIMIT ${lim}`, params);
      const more = r.rows.length > q.limit;
      const rows = r.rows.slice(0, q.limit);
      const cnt = await c.query<{ status: string; n: number }>(`SELECT status, count(*)::int AS n FROM issues WHERE ${scope} GROUP BY status`, base);
      const counts = { open: 0, in_progress: 0, resolved: 0 } as Record<string, number>;
      for (const x of cnt.rows) counts[x.status] = x.n;
      const who = await names([...new Set(rows.flatMap((x) => [x.created_by, x.updated_by ?? x.created_by]))]);
      return { issues: rows.map((x) => out(m, x, who)), counts, next: more ? rows[rows.length - 1].cursor : null };
    });
  });

  app.post('/v1/m/:mid/issues', async (req) => {
    const { mid } = parse(Mid, req.params);
    const b = parse(z.object({
      id: Uuid, booth: PartNo, category: z.enum(ISSUE_CATEGORIES), title: Title, details: Details.optional(), clientAt: z.string().datetime().optional(),
    }).strict(), req.body); // strict: no location (spec location-consent L2)
    const m = await member(req.userId, mid);
    ownBooth(m, b.booth);
    const pool = await statePool(m.stateCode);
    const res = await inParty(pool, m.partyId, async (c) => {
      const booth = await c.query('SELECT 1 FROM booths WHERE ac_no = $1 AND part_no = $2 AND deleted_at IS NULL', [m.acNo, b.booth]);
      if (!booth.rowCount) throw notFound('booth_not_found');
      const today = await c.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM issues WHERE created_by = $1 AND created_at >= now() - interval '1 day'`, [m.userId]);
      const ins = await c.query<Row>(
        `INSERT INTO issues (id, party_id, party_ac_id, ac_no, part_no, category, title, details, created_by, created_role, client_at, updated_by, updated_role)
         SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$9,$10 WHERE $12::boolean
         ON CONFLICT (id) DO NOTHING RETURNING ${COLS}`,
        [b.id, m.partyId, m.partyAcId, m.acNo, b.booth, b.category, b.title, b.details || null,
          m.userId, role(m), b.clientAt ?? null, today.rows[0].n < DAILY_LIMIT],
      );
      if (ins.rows[0]) return { row: ins.rows[0], created: true };
      // Not inserted: a resend of the same issue, an id used elsewhere, or the daily limit.
      const prev = await c.query<Row>(`SELECT ${COLS} FROM issues WHERE id = $1 AND party_ac_id = $2 AND created_by = $3`, [b.id, m.partyAcId, m.userId]);
      if (prev.rows[0]) return { row: prev.rows[0], created: false };
      // Under the limit, nothing inserted = ON CONFLICT hit: the id belongs to another team (RLS hides the row, not the key).
      if (today.rows[0].n < DAILY_LIMIT) throw conflict('id_taken', 'This issue id is already used.');
      throw tooMany('too_many', 'Too many issues today. Try again tomorrow.');
    });
    if (res.created) await log(m, 'issue.create', b.id, { booth: b.booth, category: b.category });
    return out(m, res.row, await names([res.row.created_by]));
  });

  app.patch('/v1/m/:mid/issues/:id', async (req) => {
    const { mid, id } = parse(MidId, req.params);
    const b = parse(z.object({
      title: Title.optional(), details: Details.nullable().optional(), category: z.enum(ISSUE_CATEGORIES).optional(), status: z.enum(ISSUE_STATUSES).optional(),
    }).refine((x) => Object.keys(x).length > 0, { message: 'Nothing to change.' }), req.body);
    const m = await member(req.userId, mid);
    const pool = await statePool(m.stateCode);
    const row = await inParty(pool, m.partyId, async (c) => {
      const cur = await load(c, m, id, true);
      // spec booth-issues-events-colours A3: a volunteer may set the status of any issue in their own booths (load()
      // already hides other booths); editing the text stays limited to their own open issues.
      const textChange = b.title !== undefined || b.details !== undefined || b.category !== undefined;
      if (!isAdmin(m) && textChange) {
        if (cur.created_by !== m.userId) throw new ApiError(403, 'not_yours', 'You can change only issues you reported.');
        if (cur.status !== 'open') throw conflict('not_open', 'This issue is already being handled.');
      }
      const r = await c.query<Row>(
        `UPDATE issues SET title = COALESCE($2, title),
                details = CASE WHEN $3::boolean THEN $4 ELSE details END,
                category = COALESCE($5, category),
                status = COALESCE($6, status),
                resolved_at = CASE WHEN $6 IS NULL THEN resolved_at WHEN $6 = 'resolved' THEN COALESCE(resolved_at, now()) ELSE NULL END,
                updated_at = now(), updated_by = $7, updated_role = $8
          WHERE id = $1 RETURNING ${COLS}`,
        [id, b.title ?? null, b.details !== undefined, b.details || null, b.category ?? null, b.status ?? null, m.userId, role(m)],
      );
      return r.rows[0];
    });
    await log(m, 'issue.update', id, { fields: Object.keys(b), ...(b.status ? { status: b.status } : {}) });
    return out(m, row, await names([row.created_by, row.updated_by ?? row.created_by]));
  });

  app.delete('/v1/m/:mid/issues/:id', async (req) => {
    const { mid, id } = parse(MidId, req.params);
    const m = await member(req.userId, mid);
    if (!isAdmin(m)) throw new ApiError(403, 'admin_only', 'Only your admin can delete an issue.');
    const pool = await statePool(m.stateCode);
    await inParty(pool, m.partyId, async (c) => {
      await load(c, m, id, true);
      await c.query('UPDATE issues SET deleted_at = now(), updated_at = now(), updated_by = $2 WHERE id = $1', [id, m.userId]);
    });
    await log(m, 'issue.delete', id);
    return { ok: true };
  });
}
