/**
 * Team calendar (spec booth-issues-events-colours A5, A6). Admins schedule, cancel and delete; since spec
 * phones-meetings-search A5 volunteers see no meetings (areaSql stays for safety). Scope is always the caller's team
 * (`party_ac_id`) under party RLS; ids of other teams answer 404.
 */
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { inParty, statePool } from '../db/pools.js';
import { actorRole, audit, requireFeature, requireMembership, type Membership } from '../lib/access.js';
import { ApiError, invalid, notFound } from '../lib/errors.js';
import { DateStr, Mobile, parse, PartNo, Uuid } from '../lib/http.js';
import { areaCols } from '../lib/places.js';

export const EVENT_KINDS = ['personal', 'outreach', 'rally', 'door_to_door', 'other'] as const;
const REMIND = [0, 15, 60, 1440] as const;
const TZ = 'Asia/Kolkata';
const MAX_DAYS = 62;

const Mid = z.object({ mid: Uuid });
const MidId = z.object({ mid: Uuid, id: Uuid });
const PlaceSchema = z.discriminatedUnion('level', [
  z.object({ level: z.literal('assembly') }),
  z.object({ level: z.literal('zone'), zoneId: Uuid }),
  z.object({ level: z.literal('booth'), booth: PartNo }),
  z.object({ level: z.literal('village'), village: z.string().trim().min(1).max(120) }),
  // spec trend-meetings-places B2
  z.object({ level: z.literal('block'), block: z.string().trim().min(1).max(80) }),
  z.object({ level: z.literal('area'), area: z.string().trim().min(1).max(120) }),
]);
type Level = 'assembly' | 'zone' | 'booth' | 'village' | 'block' | 'area';
const Fields = {
  kind: z.enum(EVENT_KINDS),
  title: z.string().trim().min(3, 'Write at least 3 letters.').max(120),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }),
  place: PlaceSchema,
  contactName: z.string().trim().min(2, 'Write the contact name.').max(80),
  contactPhone: Mobile,
  remindMin: z.number().int().refine((x) => (REMIND as readonly number[]).includes(x), 'Pick a reminder from the list.'),
  notes: z.string().trim().max(1000),
};
const Create = z.object({ ...Fields, remindMin: Fields.remindMin.default(60), notes: Fields.notes.optional() }).strict();
const Patch = z.object({
  kind: Fields.kind.optional(), title: Fields.title.optional(), startsAt: Fields.startsAt.optional(), endsAt: Fields.endsAt.optional(),
  place: Fields.place.optional(), contactName: Fields.contactName.optional(), contactPhone: Fields.contactPhone.optional(),
  remindMin: Fields.remindMin.optional(), notes: Fields.notes.nullable().optional(),
}).strict().refine((x) => Object.keys(x).length > 0, { message: 'Nothing to change.' });

type Row = {
  id: string; kind: string; title: string; starts_at: Date; ends_at: Date; place_level: Level;
  zone_id: string | null; zone_name: string | null; part_no: number | null; village: string | null; block: string | null; area: string | null;
  contact_name: string; contact_phone: string; remind_min: number; notes: string | null; created_by: string; updated_at: Date; deleted_at?: Date | null;
};
const COLS = `e.id, e.kind, e.title, e.starts_at, e.ends_at, e.place_level, e.zone_id, z.name AS zone_name, e.part_no, e.village, e.block, e.area,
              e.contact_name, e.contact_phone, e.remind_min, e.notes, e.created_by, e.updated_at`;
const FROM = 'team_events e LEFT JOIN zones z ON z.id = e.zone_id';

const out = (r: Row) => ({
  id: r.id, kind: r.kind, title: r.title, startsAt: r.starts_at.toISOString(), endsAt: r.ends_at.toISOString(),
  place: { level: r.place_level, zoneId: r.zone_id, zoneName: r.zone_name, booth: r.part_no, village: r.village, block: r.block, area: r.area },
  ...(r.deleted_at ? { cancelledAt: r.deleted_at.toISOString() } : {}),
  contactName: r.contact_name, contactPhone: r.contact_phone, remindMin: r.remind_min, notes: r.notes, updatedAt: r.updated_at.toISOString(),
});

const adminOnly = (m: Membership) => {
  if (m.role !== 'admin') throw new ApiError(403, 'admin_only', 'Only your admin can schedule events.');
};

function checkTimes(start: Date, end: Date) {
  if (!(end > start)) throw invalid('end_before_start', 'End time must be after the start time.');
  if (end.getTime() - start.getTime() > 24 * 3600_000) throw invalid('too_long', 'An event can be at most 24 hours long.');
}
function notPast(start: Date) {
  if (start.getTime() < Date.now() - 3600_000) throw invalid('in_past', 'Pick a time from now on.');
}

/** Checks the place belongs to this team and returns the columns to store. */
async function placeCols(c: pg.PoolClient, m: Membership, p: z.infer<typeof PlaceSchema>) {
  if (p.level === 'zone') {
    const r = await c.query('SELECT 1 FROM zones WHERE id = $1 AND party_id = $2 AND ac_no = $3', [p.zoneId, m.partyId, m.acNo]);
    if (!r.rowCount) throw notFound('zone_not_found');
    return { ...NONE, level: p.level, zone: p.zoneId };
  }
  if (p.level === 'booth') {
    const r = await c.query('SELECT 1 FROM booths WHERE ac_no = $1 AND part_no = $2 AND deleted_at IS NULL', [m.acNo, p.booth]);
    if (!r.rowCount) throw notFound('booth_not_found');
    return { ...NONE, level: p.level, part: p.booth };
  }
  if (p.level === 'village') {
    const r = await c.query<{ locality: string }>(
      'SELECT locality FROM booths WHERE ac_no = $1 AND lower(locality) = lower($2) AND deleted_at IS NULL LIMIT 1', [m.acNo, p.village]);
    if (!r.rowCount) throw notFound('village_not_found');
    return { ...NONE, level: p.level, village: r.rows[0].locality };
  }
  if (p.level === 'block') {
    const r = await c.query<{ block: string }>(
      'SELECT block FROM booths WHERE ac_no = $1 AND lower(block) = lower($2) AND deleted_at IS NULL LIMIT 1', [m.acNo, p.block]);
    if (!r.rowCount) throw notFound('block_not_found');
    return { ...NONE, level: p.level, block: r.rows[0].block };
  }
  if (p.level === 'area') {
    const col = (await areaCols(c, m.acNo)).en;
    const r = await c.query<{ a: string }>(
      `SELECT ${col} AS a FROM booths WHERE ac_no = $1 AND lower(${col}) = lower($2) AND deleted_at IS NULL LIMIT 1`, [m.acNo, p.area]);
    if (!r.rowCount) throw notFound('area_not_found');
    return { ...NONE, level: p.level, area: r.rows[0].a };
  }
  return { ...NONE, level: p.level };
}
const NONE = { zone: null as string | null, part: null as number | null, village: null as string | null, block: null as string | null, area: null as string | null };

/**
 * spec trend-meetings-places A1/B1: which meetings belong to a place (SQL on alias e, params appended). Whole assembly =
 * all; a zone / block / area = meetings set there + meetings set for a booth inside it; a booth = meetings set there.
 */
function placeFilter(q: { zone?: string; block?: string; area?: string; booth?: number }, areaCol: string, params: unknown[]) {
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
  if (q.booth) return ` AND e.place_level = 'booth' AND e.part_no = ${p(q.booth)}`;
  if (q.zone) {
    const z = p(q.zone);
    return ` AND ((e.place_level = 'zone' AND e.zone_id = ${z}::uuid) OR (e.place_level = 'booth' AND e.part_no IN
      (SELECT bb.part_no FROM zone_booths zb JOIN booths bb ON bb.id = zb.booth_id WHERE zb.zone_id = ${z}::uuid)))`;
  }
  if (q.block) {
    const b = p(q.block);
    return ` AND ((e.place_level = 'block' AND lower(e.block) = lower(${b})) OR (e.place_level = 'booth' AND e.part_no IN
      (SELECT bb.part_no FROM booths bb WHERE bb.ac_no = e.ac_no AND lower(bb.block) = lower(${b}) AND bb.deleted_at IS NULL)))`;
  }
  if (q.area) {
    const a = p(q.area);
    return ` AND ((e.place_level = 'area' AND lower(e.area) = lower(${a})) OR (e.place_level = 'booth' AND e.part_no IN
      (SELECT bb.part_no FROM booths bb WHERE bb.ac_no = e.ac_no AND lower(bb.${areaCol}) = lower(${a}) AND bb.deleted_at IS NULL)))`;
  }
  return '';
}

/** Volunteer area filter (SQL on alias e), params appended. Admins see the whole team. */
function areaSql(m: Membership, params: unknown[], areaCol = 'area') {
  if (m.role === 'admin') return '';
  params.push(m.booths);
  const b = `$${params.length}::smallint[]`;
  return ` AND (e.place_level = 'assembly'
     OR (e.place_level = 'booth' AND e.part_no = ANY(${b}))
     OR (e.place_level = 'zone' AND e.zone_id IN (SELECT zb.zone_id FROM zone_booths zb JOIN booths bb ON bb.id = zb.booth_id
                                                  WHERE bb.ac_no = e.ac_no AND bb.part_no = ANY(${b})))
     OR (e.place_level = 'village' AND lower(e.village) IN (SELECT lower(bb.locality) FROM booths bb WHERE bb.ac_no = e.ac_no AND bb.part_no = ANY(${b})))
     OR (e.place_level = 'block' AND lower(e.block) IN (SELECT lower(bb.block) FROM booths bb WHERE bb.ac_no = e.ac_no AND bb.part_no = ANY(${b})))
     OR (e.place_level = 'area' AND lower(e.area) IN (SELECT lower(bb.${areaCol}) FROM booths bb WHERE bb.ac_no = e.ac_no AND bb.part_no = ANY(${b}))))`;
}

/** Live (not cancelled, not deleted) meeting of this team, or 404. `cancelled` also accepts cancelled ones (for delete). */
async function loadOne(c: pg.PoolClient, m: Membership, id: string, lock = false, cancelled = false): Promise<Row> {
  const r = await c.query<Row>(
    `SELECT ${COLS} FROM ${FROM} WHERE e.id = $1 AND e.party_ac_id = $2 AND e.removed_at IS NULL${cancelled ? '' : ' AND e.deleted_at IS NULL'}${lock ? ' FOR UPDATE OF e' : ''}`,
    [id, m.partyAcId]);
  if (!r.rows[0]) throw notFound();
  return r.rows[0];
}

const log = (m: Membership, action: string, id: string, details?: Record<string, unknown>) =>
  audit({ actor: m.userId, role: actorRole(m), action, partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo, entity: 'team_event', entityId: id, details });

export async function teamEventRoutes(app: FastifyInstance) {
  // spec trend-meetings-places A1/B1: scheduled (end not passed) / completed (end passed) / cancelled, for a place.
  app.get('/v1/m/:mid/events/summary', async (req) => {
    const { mid } = parse(Mid, req.params);
    const q = parse(z.object({
      zone: Uuid.optional(), booth: PartNo.optional(), block: z.string().trim().min(1).max(80).optional(), area: z.string().trim().min(1).max(120).optional(),
      list: z.enum(['scheduled', 'completed', 'cancelled']).optional(),
    }), req.query);
    const m = await requireMembership(req.userId, mid, 'admin');
    requireFeature(m, 'meetings'); // spec feature-switches F2
    const pool = await statePool(m.stateCode);
    return inParty(pool, m.partyId, async (c) => {
      const params: unknown[] = [m.partyAcId];
      const where = `e.party_ac_id = $1 AND e.removed_at IS NULL${placeFilter(q, (await areaCols(c, m.acNo)).en, params)}`;
      const n = (await c.query<{ scheduled: number; completed: number; cancelled: number }>(
        `SELECT count(*) FILTER (WHERE e.deleted_at IS NULL AND e.ends_at > now())::int AS scheduled,
                count(*) FILTER (WHERE e.deleted_at IS NULL AND e.ends_at <= now())::int AS completed,
                count(*) FILTER (WHERE e.deleted_at IS NOT NULL)::int AS cancelled
           FROM team_events e WHERE ${where}`, params)).rows[0];
      if (!q.list) return n;
      const cond = q.list === 'cancelled' ? 'e.deleted_at IS NOT NULL' : `e.deleted_at IS NULL AND e.ends_at ${q.list === 'scheduled' ? '>' : '<='} now()`;
      const order = q.list === 'scheduled' ? 'e.starts_at, e.id' : 'e.starts_at DESC, e.id';
      const r = await c.query<Row>(`SELECT ${COLS}, e.deleted_at FROM ${FROM} WHERE ${where} AND ${cond} ORDER BY ${order} LIMIT 200`, params);
      return { ...n, items: r.rows.map(out) };
    });
  });

  app.get('/v1/m/:mid/events', async (req) => {
    const { mid } = parse(Mid, req.params);
    const q = parse(z.object({ from: DateStr, to: DateStr }), req.query);
    const days = (Date.parse(q.to) - Date.parse(q.from)) / 86_400_000;
    if (!(days >= 0) || days > MAX_DAYS) throw invalid('range', `Pick at most ${MAX_DAYS} days.`);
    const m = await requireMembership(req.userId, mid);
    requireFeature(m, 'meetings'); // spec feature-switches F2
    // spec phones-meetings-search A5: meetings are for admins only; volunteers get an empty calendar.
    if (m.role !== 'admin') return { events: [], canEdit: false };
    const pool = await statePool(m.stateCode);
    return inParty(pool, m.partyId, async (c) => {
      const params: unknown[] = [m.partyAcId, q.from, q.to];
      const area = areaSql(m, params, (await areaCols(c, m.acNo)).en);
      const r = await c.query<Row>(
        `SELECT ${COLS} FROM ${FROM}
          WHERE e.party_ac_id = $1 AND e.deleted_at IS NULL AND e.removed_at IS NULL
            AND e.starts_at < (($3::date + 1)::timestamp AT TIME ZONE '${TZ}') AND e.ends_at > ($2::date::timestamp AT TIME ZONE '${TZ}')${area}
          ORDER BY e.starts_at, e.id LIMIT 500`, params);
      return { events: r.rows.map(out), canEdit: m.role === 'admin' };
    });
  });

  app.post('/v1/m/:mid/events', async (req) => {
    const { mid } = parse(Mid, req.params);
    const m = await requireMembership(req.userId, mid);
    requireFeature(m, 'meetings'); // spec feature-switches F2
    adminOnly(m);
    const b = parse(Create, req.body);
    const start = new Date(b.startsAt);
    const end = new Date(b.endsAt);
    checkTimes(start, end);
    notPast(start);
    const pool = await statePool(m.stateCode);
    const row = await inParty(pool, m.partyId, async (c) => {
      const p = await placeCols(c, m, b.place);
      const ins = await c.query<{ id: string }>(
        `INSERT INTO team_events (party_id, party_ac_id, ac_no, kind, title, starts_at, ends_at, place_level, zone_id, part_no, village,
                                  contact_name, contact_phone, remind_min, remind_at, notes, created_by, updated_by, block, area)
         VALUES ($1,$2,$3,$4,$5,$6::timestamptz,$7::timestamptz,$8,$9::uuid,$10::smallint,$11,$12,$13,$14::int, CASE WHEN $14::int = 0 THEN NULL ELSE $6::timestamptz - make_interval(mins => $14::int) END, $15,$16,$16,$17,$18)
         RETURNING id`,
        [m.partyId, m.partyAcId, m.acNo, b.kind, b.title, start, end, p.level, p.zone, p.part, p.village,
          b.contactName, b.contactPhone, b.remindMin, b.notes || null, m.userId, p.block, p.area]);
      return loadOne(c, m, ins.rows[0].id);
    });
    await log(m, 'event.create', row.id, { kind: b.kind, place: b.place.level });
    return out(row);
  });

  app.patch('/v1/m/:mid/events/:id', async (req) => {
    const { mid, id } = parse(MidId, req.params);
    const m = await requireMembership(req.userId, mid);
    requireFeature(m, 'meetings'); // spec feature-switches F2
    adminOnly(m);
    const b = parse(Patch, req.body);
    const pool = await statePool(m.stateCode);
    const row = await inParty(pool, m.partyId, async (c) => {
      const cur = await loadOne(c, m, id, true);
      const start = b.startsAt ? new Date(b.startsAt) : cur.starts_at;
      const end = b.endsAt ? new Date(b.endsAt) : cur.ends_at;
      checkTimes(start, end);
      if (b.startsAt) notPast(start);
      const p = b.place ? await placeCols(c, m, b.place) : null;
      const remind = b.remindMin ?? cur.remind_min;
      const rearm = b.startsAt !== undefined || b.remindMin !== undefined;
      await c.query(
        `UPDATE team_events SET kind = COALESCE($2::text, kind), title = COALESCE($3::text, title), starts_at = $4::timestamptz, ends_at = $5::timestamptz,
                place_level = CASE WHEN $6::boolean THEN $7::text ELSE place_level END,
                zone_id = CASE WHEN $6::boolean THEN $8::uuid ELSE zone_id END,
                part_no = CASE WHEN $6::boolean THEN $9::smallint ELSE part_no END,
                village = CASE WHEN $6::boolean THEN $10::text ELSE village END,
                block = CASE WHEN $6::boolean THEN $18::text ELSE block END,
                area = CASE WHEN $6::boolean THEN $19::text ELSE area END,
                contact_name = COALESCE($11::text, contact_name), contact_phone = COALESCE($12::text, contact_phone),
                remind_min = $13::int, remind_at = CASE WHEN $13::int = 0 THEN NULL ELSE $4::timestamptz - make_interval(mins => $13::int) END,
                reminded_at = CASE WHEN $14::boolean THEN NULL ELSE reminded_at END,
                notes = CASE WHEN $15::boolean THEN $16::text ELSE notes END,
                updated_at = now(), updated_by = $17
          WHERE id = $1`,
        [id, b.kind ?? null, b.title ?? null, start, end, !!p, p?.level ?? null, p?.zone ?? null, p?.part ?? null, p?.village ?? null,
          b.contactName ?? null, b.contactPhone ?? null, remind, rearm, b.notes !== undefined, b.notes || null, m.userId, p?.block ?? null, p?.area ?? null]);
      return loadOne(c, m, id);
    });
    await log(m, 'event.update', id, { fields: Object.keys(b) });
    return out(row);
  });

  app.delete('/v1/m/:mid/events/:id', async (req) => {
    const { mid, id } = parse(MidId, req.params);
    // spec phones-meetings-search A3: ?hard=1 deletes (any meeting, also past / cancelled); without it = Cancel.
    const { hard } = parse(z.object({ hard: z.enum(['0', '1']).optional() }), req.query);
    const m = await requireMembership(req.userId, mid);
    requireFeature(m, 'meetings'); // spec feature-switches F2
    adminOnly(m);
    const pool = await statePool(m.stateCode);
    await inParty(pool, m.partyId, async (c) => {
      await loadOne(c, m, id, true, hard === '1');
      if (hard === '1') await c.query('UPDATE team_events SET removed_at = now(), removed_by = $2, updated_at = now(), updated_by = $2 WHERE id = $1', [id, m.userId]);
      else await c.query('UPDATE team_events SET deleted_at = now(), updated_at = now(), updated_by = $2 WHERE id = $1', [id, m.userId]);
    });
    await log(m, hard === '1' ? 'event.delete' : 'event.cancel', id);
    return { ok: true };
  });
}
