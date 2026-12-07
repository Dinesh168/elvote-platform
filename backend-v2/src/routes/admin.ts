/** Party admin routes (one party × AC). Every number comes from the pre-computed counters. */
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { approveVolunteer, rejectVolunteer } from '../lib/members.js';
import { core, inParty, statePool } from '../db/pools.js';
import { traceVoter } from '../lib/trace.js';
import { actorRole, audit, checkLimit, requireFeature, requireMembership, type FeatureKey, type Membership } from '../lib/access.js';
import { sha256 } from '../lib/auth.js';
import { saveImage } from '../lib/images.js';
import { ApiError, conflict, invalid, notFound } from '../lib/errors.js';
import { newCode, openCode, sealCode } from '../lib/joinCode.js';
import { DateStr, parse, PartNo, Uuid } from '../lib/http.js';
import { DRIVE_NAMES, DRIVE_SEGMENTS, segmentSql, type Segment } from '../lib/voters.js';
import { areaYear, autoStrength, loadAc, pickParty } from '../lib/pastResults.js';
import { teamParty } from './results.js';
import { areaCols, type AreaCols } from '../lib/places.js';
import { RANGES, volunteerSummary } from '../lib/volunteerSummary.js';
import { istToday } from '../lib/time.js';
import { notify, tellBooths } from '../lib/notify.js';
import { ADMIN_MAX_BOOTHS, checkBoothsExist, setBooths } from '../lib/boothAssign.js';
import { PLACE_KINDS, partsOf, surnameBooths, surnameList, surnamePlaces, type PlaceKind } from '../lib/surnames.js';

const Mid = z.object({ mid: Uuid });
const COUNTER_COLS = ['total', 'met', 'our', 'target', 'opp', 'moved', 'with_mobile', 'our_mobile', 'target_mobile', 'opp_mobile', 'houses', 'houses_visited',
  'houses_with_mobile', 'our_houses', 'target_houses', 'opp_houses', 'houses_xl', 'houses_l', 'houses_m', 'houses_s', 'house_voters_xl', 'house_voters_l', 'house_voters_m', 'house_voters_s', 'first_time', 'young', 'mid', 'senior', 'male', 'female', 'third', 'help_needed',
  'voted', 'our_voted', 'target_voted', 'opp_voted', 'help_voted', 'died', 'not_found'] as const;
type Counters = Record<(typeof COUNTER_COLS)[number], number>;
const SUMS = COUNTER_COLS.map((c) => `COALESCE(sum(s.${c}), 0)::int AS ${c}`).join(', ');
const camel = (s: string) => s.replace(/_([a-z])/g, (_, x: string) => x.toUpperCase());
const toCamel = (c: Counters) => Object.fromEntries(Object.entries(c).map(([k, v]) => [camel(k), v]));

async function admin(req: { userId: string; params: unknown }, feature?: FeatureKey) {
  const { mid } = parse(Mid, req.params);
  const m = await requireMembership(req.userId, mid, 'admin');
  if (feature) requireFeature(m, feature);
  return { m, pool: await statePool(m.stateCode) };
}

/** Booth filter for a dashboard scope (zone or single booth) → SQL on alias `s` (stats_booth). */
function scopeSql(params: unknown[], zone?: string, booth?: number, area?: string, block?: string, areaCol: AreaCols['en'] = 'area') {
  let sql = '';
  if (zone) { params.push(zone); sql += ` AND s.booth_id IN (SELECT booth_id FROM zone_booths WHERE zone_id = $${params.length})`; }
  // spec easy-redesign B2 / trend-meetings-places P1: area = booths.area, or the village when the AC has no real areas
  if (area) { params.push(area); sql += ` AND s.booth_id IN (SELECT id FROM booths WHERE ${areaCol} = $${params.length})`; }
  // spec block-ac50-meta K1: block (a group of booths set from the booth data)
  if (block) { params.push(block); sql += ` AND s.booth_id IN (SELECT id FROM booths WHERE block = $${params.length})`; }
  if (booth) { params.push(booth); sql += ` AND s.part_no = $${params.length}`; }
  return sql;
}

/** Worked-out strength per booth for this team (spec real-demo-data B3); an admin's own setting overrides it. */
async function strengthOf(pool: pg.Pool, m: Membership) {
  const res = await loadAc(pool, m.acNo);
  const party = pickParty(res, undefined, await teamParty(m));
  const auto = autoStrength(res, party);
  const fn = (part: number, set: string | null) => (set ? { strength: set, strengthSource: 'admin' as const } : { strength: auto.get(part) ?? 'M', strengthSource: 'auto' as const });
  // spec map-results M3: last election per booth for this team's party (year, our %, main rival, margin, votes).
  const year = [...res.keys()].sort((a, b) => a - b).at(-1);
  const last = new Map<number, { year: number; party: string; ours: number; oursVotes: number; rival: string | null; rivalPct: number; rivalVotes: number; margin: number }>();
  if (party && year) {
    for (const b of res.get(year)!.values()) {
      const a = areaYear([b], party);
      const rival = Object.entries(a.votes).filter(([k]) => k !== party).sort((x, y) => y[1] - x[1])[0];
      last.set(b.part, { year, party, ours: a.ours, oursVotes: a.oursVotes, rival: rival?.[0] ?? null, rivalPct: rival ? a.shares[rival[0]] ?? 0 : 0, rivalVotes: a.rivalVotes, margin: a.margin });
    }
  }
  return Object.assign(fn, { auto, last });
}

/** spec booth-map M4: volunteers per booth with the first one's name and mobile (the admin calls them from the map). */
async function volunteersByBooth(m: Membership): Promise<Map<number, { n: number; name: string; mobile: string | null }>> {
  const r = await core.query<{ part_no: number; n: number; name: string; mobile: string | null }>(
    `SELECT DISTINCT ON (mb.part_no) mb.part_no, count(*) OVER (PARTITION BY mb.part_no)::int AS n, u.name, u.mobile
       FROM memberships ms JOIN membership_booths mb ON mb.membership_id = ms.id AND NOT mb.requested JOIN users u ON u.id = ms.user_id
      WHERE ms.party_constituency_id = $1 AND ms.status = 'approved' AND ms.role = 'volunteer'
      ORDER BY mb.part_no, ms.created_at`, // spec admin-booths AB17: approved booths only
    [m.partyAcId],
  );
  return new Map(r.rows.map((x) => [x.part_no, { n: x.n, name: x.name, mobile: x.mobile }]));
}

async function workersByBooth(m: Membership): Promise<Map<number, number>> {
  const r = await core.query<{ part_no: number; n: number }>(
    `SELECT mb.part_no, count(*)::int AS n FROM memberships ms JOIN membership_booths mb ON mb.membership_id = ms.id AND NOT mb.requested
      WHERE ms.party_constituency_id = $1 AND ms.status = 'approved' AND ms.role = 'volunteer' GROUP BY mb.part_no`,
    [m.partyAcId],
  );
  return new Map(r.rows.map((x) => [x.part_no, x.n]));
}

export async function adminRoutes(app: FastifyInstance) {
  app.get('/v1/m/:mid/dashboard', async (req) => {
    const { m, pool } = await admin(req);
    const q = parse(z.object({ zone: Uuid.optional(), booth: PartNo.optional(), area: z.string().trim().min(1).max(80).optional(), block: z.string().trim().min(1).max(80).optional() }), req.query);
    const workers = await workersByBooth(m);
    const sOf = await strengthOf(pool, m);
    const ac = await areaCols(pool, m.acNo);
    return inParty(pool, m.partyId, async (c) => {
      const params: unknown[] = [m.partyId, m.acNo];
      const scope = scopeSql(params, q.zone, q.booth, q.area, q.block, ac.en);
      const tot =(await c.query<Counters>(`SELECT ${SUMS} FROM stats_booth s WHERE s.party_id = $1 AND s.ac_no = $2${scope}`, params)).rows[0];

      const booths = await c.query<{ part_no: number; strength: string | null; total: number; met: number }>(
        `SELECT s.part_no, bp.strength, s.total, s.met FROM stats_booth s LEFT JOIN booth_party_info bp ON bp.party_id = s.party_id AND bp.booth_id = s.booth_id
          WHERE s.party_id = $1 AND s.ac_no = $2${scope}`, params);
      const strength = { S: 0, M: 0, W: 0 };
      let withWorker = 0;
      for (const b of booths.rows) {
        strength[sOf(b.part_no, b.strength).strength as 'S' | 'M' | 'W']++;
        if (workers.get(b.part_no)) withWorker++;
      }

      const zones = await c.query<{ id: string; number: number; name: string; total: number; met: number; booths: number }>(
        `SELECT z.id, z.number, z.name, COALESCE(sum(s.total), 0)::int AS total, COALESCE(sum(s.met), 0)::int AS met, count(s.booth_id)::int AS booths
           FROM zones z LEFT JOIN zone_booths zb ON zb.zone_id = z.id
           LEFT JOIN stats_booth s ON s.party_id = z.party_id AND s.booth_id = zb.booth_id
          WHERE z.party_id = $1 AND z.ac_no = $2 GROUP BY z.id ORDER BY z.number`, [m.partyId, m.acNo]);

      const tParams: unknown[] = [m.partyId, m.acNo];
      const tScope = scopeSql(tParams, q.zone, q.booth, q.area, q.block, ac.en).replaceAll('s.part_no', 'b.part_no').replaceAll('s.booth_id', 'b.id');
      const trend = await c.query<{ day: string; contacted: number }>(
        `SELECT to_char(d.day, 'YYYY-MM-DD') AS day, COALESCE(sum(s.contacted), 0)::int AS contacted
           FROM generate_series(current_date - 6, current_date, interval '1 day') AS d(day)
           LEFT JOIN (stats_booth_daily s JOIN booths b ON b.id = s.booth_id) ON s.day = d.day::date AND s.party_id = $1 AND s.ac_no = $2${tScope}
          GROUP BY d.day ORDER BY d.day`, tParams);

      const top = await c.query<{ user_id: string; contacted: number; today: number }>(
        `SELECT user_id, count(DISTINCT voter_id)::int AS contacted,
                count(DISTINCT voter_id) FILTER (WHERE at >= date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')::int AS today
           FROM contact_events WHERE party_id = $1 AND ac_no = $2 AND at > now() - interval '30 days'
          GROUP BY user_id ORDER BY contacted DESC LIMIT 10`, [m.partyId, m.acNo]);
      const names = await namesOf(top.rows.map((t) => t.user_id));

      // spec map-trend Y1: yesterday vs the day before (India time), and the best booth yesterday.
      const ist = `(at AT TIME ZONE 'Asia/Kolkata')::date`;
      const day0 = `(now() AT TIME ZONE 'Asia/Kolkata')::date`;
      const yd = await c.query<{ d: number; met: number; ours: number }>(
        `SELECT (${day0} - ${ist})::int AS d, count(DISTINCT voter_id)::int AS met, count(DISTINCT voter_id) FILTER (WHERE change->>'group' = 'our')::int AS ours
           FROM contact_events WHERE party_id = $1 AND ac_no = $2 AND at > now() - interval '3 days' AND (${day0} - ${ist}) IN (1, 2) GROUP BY 1`, [m.partyId, m.acNo]);
      const best = await c.query<{ part_no: number; n: number }>(
        `SELECT part_no, count(DISTINCT voter_id)::int AS n FROM contact_events
          WHERE party_id = $1 AND ac_no = $2 AND at > now() - interval '3 days' AND (${day0} - ${ist}) = 1 GROUP BY part_no ORDER BY 2 DESC, 1 LIMIT 1`, [m.partyId, m.acNo]);
      const y1 = yd.rows.find((x) => x.d === 1) ?? { met: 0, ours: 0 };
      const y2 = yd.rows.find((x) => x.d === 2) ?? { met: 0, ours: 0 };
      const change = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : null);
      // Quiet volunteers: approved, no meeting for 3 days or more (or never).
      const vols = await core.query<{ user_id: string; name: string; booths: number[] }>(
        `SELECT ms.user_id, u.name, COALESCE(array_agg(mb.part_no ORDER BY mb.part_no) FILTER (WHERE mb.part_no IS NOT NULL), '{}') AS booths
           FROM memberships ms JOIN users u ON u.id = ms.user_id LEFT JOIN membership_booths mb ON mb.membership_id = ms.id AND NOT mb.requested
          WHERE ms.party_constituency_id = $1 AND ms.role = 'volunteer' AND ms.status = 'approved' GROUP BY ms.user_id, u.name`, [m.partyAcId]);
      const lastAt = await c.query<{ user_id: string; last: Date }>(
        `SELECT user_id, max(at) AS last FROM contact_events WHERE party_id = $1 AND ac_no = $2 AND user_id = ANY($3::uuid[]) GROUP BY user_id`,
        [m.partyId, m.acNo, vols.rows.map((v) => v.user_id)]);
      const lastOf = new Map(lastAt.rows.map((x) => [x.user_id, x.last]));
      const quiet = vols.rows
        .map((v) => { const l = lastOf.get(v.user_id); return { userId: v.user_id, name: v.name, booths: v.booths, days: l ? Math.floor((Date.now() - l.getTime()) / 86_400_000) : null }; })
        .filter((v) => v.days === null || v.days >= 3)
        .sort((a, b) => (b.days ?? 9999) - (a.days ?? 9999));

      const today = trend.rows.at(-1)?.contacted ?? 0;
      return {
        yesterday: { met: y1.met, metChange: change(y1.met, y2.met), ours: y1.ours, oursChange: change(y1.ours, y2.ours), bestBooth: best.rows[0]?.part_no ?? null },
        quiet,
        scope: { zone: q.zone ?? null, booth: q.booth ?? null, acNo: m.acNo, acName: m.acName },
        visitedToday: today,
        totals: toCamel(tot),
        pollingStations: { total: booths.rowCount, strong: strength.S, moderate: strength.M, weak: strength.W, withWorker, withoutWorker: (booths.rowCount ?? 0) - withWorker },
        charts: {
          groups: { our: tot.our, target: tot.target, opp: tot.opp, notMet: tot.total - tot.met },
          ages: { firstTime: tot.first_time, young: tot.young, mid: tot.mid, senior: tot.senior },
          strength,
          houses: { our: tot.our_houses, target: tot.target_houses, opp: tot.opp_houses, notVisited: tot.houses - tot.houses_visited },
          zones: zones.rows.map((z) => ({ id: z.id, name: z.name, booths: z.booths, total: z.total, met: z.met, pct: z.total ? Math.round((z.met / z.total) * 1000) / 10 : 0 })),
          trend: trend.rows,
        },
        topWorkers: top.rows.map((t) => ({ userId: t.user_id, name: names.get(t.user_id) ?? '', contacted: t.contacted, today: t.today })),
      };
    });
  });

  /**
   * spec easy-redesign B2: every counter per booth (Complete data table, Compare booths, place pages) for the whole
   * assembly, a zone, an area or one booth, plus the 14-day work per booth and the team per booth.
   */
  app.get('/v1/m/:mid/booth-stats', async (req) => {
    const { m, pool } = await admin(req);
    const q = parse(z.object({ zone: Uuid.optional(), area: z.string().trim().min(1).max(80).optional(), block: z.string().trim().min(1).max(80).optional(), booth: PartNo.optional() }), req.query);
    // spec dec06-fixes I11: + who they are, so a place with several booths counts each volunteer once.
    const team = await core.query<{ part_no: number; vols: number; ids: string[] }>(
      `SELECT mb.part_no, count(DISTINCT ms.id)::int AS vols, array_agg(DISTINCT ms.id::text) AS ids FROM memberships ms JOIN membership_booths mb ON mb.membership_id = ms.id
        WHERE ms.party_constituency_id = $1 AND ms.status = 'approved' AND ms.role = 'volunteer' AND NOT mb.requested GROUP BY mb.part_no`, [m.partyAcId]);
    const vols = new Map(team.rows.map((x) => [x.part_no, x.vols]));
    const volIds = new Map(team.rows.map((x) => [x.part_no, x.ids]));
    // spec dec06-fixes I9: phone numbers the team collected per booth (not those already in the roll); counted live, no new column.
    const added = await inParty(pool, m.partyId, (c) => c.query<{ part_no: number; n: number }>(
      `SELECT v.part_no, count(*)::int AS n FROM voter_contacts c JOIN voters v ON v.ac_no = c.ac_no AND v.id = c.voter_id
        WHERE c.party_id = $1 AND c.ac_no = $2 AND c.mobile IS NOT NULL AND c.mobile IS DISTINCT FROM v.mobile AND v.status IN ('active','added')
        GROUP BY v.part_no`, [m.partyId, m.acNo]));
    const addedOf = new Map(added.rows.map((x) => [x.part_no, x.n]));
    const sOf = await strengthOf(pool, m);
    const ac = await areaCols(pool, m.acNo);
    return inParty(pool, m.partyId, async (c) => {
      const params: unknown[] = [m.partyId, m.acNo];
      const scope = scopeSql(params, q.zone, q.booth, q.area, q.block, ac.en);
      const r = await c.query<Counters & { part_no: number; name: string; strength_set: string | null; area: string | null; area_local: string | null; block: string | null; block_local: string | null; zone_id: string | null; zone: string | null; lat: string | null; lng: string | null }>(
        `SELECT s.*, b.name, b.${ac.en} AS area, b.${ac.local} AS area_local, b.block, b.block_local, b.lat, b.lng, z.id AS zone_id, z.name AS zone, bp.strength AS strength_set FROM stats_booth s JOIN booths b ON b.id = s.booth_id
           LEFT JOIN booth_party_info bp ON bp.party_id = s.party_id AND bp.booth_id = s.booth_id
           LEFT JOIN zone_booths zb ON zb.party_id = s.party_id AND zb.booth_id = s.booth_id LEFT JOIN zones z ON z.id = zb.zone_id
          WHERE s.party_id = $1 AND s.ac_no = $2${scope} ORDER BY s.part_no`, params);
      const dParams: unknown[] = [m.partyId, m.acNo];
      const dScope = scopeSql(dParams, q.zone, q.booth, q.area, q.block, ac.en).replaceAll('s.part_no', 'b.part_no');
      const days = await c.query<{ part_no: number; day: string; contacted: number }>(
        `SELECT b.part_no, to_char(s.day, 'YYYY-MM-DD') AS day, s.contacted FROM stats_booth_daily s JOIN booths b ON b.id = s.booth_id
          WHERE s.party_id = $1 AND s.ac_no = $2 AND s.day > current_date - 14${dScope}`, dParams);
      const today = await c.query<{ part_no: number; n: number }>(
        `SELECT part_no, count(DISTINCT voter_id)::int AS n FROM contact_events WHERE party_id = $1 AND ac_no = $2
            AND at >= date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata' GROUP BY part_no`, [m.partyId, m.acNo]);
      const todayOf = new Map(today.rows.map((x) => [x.part_no, x.n]));
      const out = r.rows.map((b) => {
        const counters = Object.fromEntries(COUNTER_COLS.map((k) => [camel(k), b[k]]));
        const last = sOf.last.get(b.part_no);
        return {
          no: b.part_no, name: b.name, area: b.area, areaLocal: b.area_local, block: b.block, blockLocal: b.block_local, zoneId: b.zone_id, zone: b.zone, lat: b.lat ? Number(b.lat) : null, lng: b.lng ? Number(b.lng) : null,
          ...counters, volunteers: vols.get(b.part_no) ?? 0, volIds: volIds.get(b.part_no) ?? [], phonesAdded: addedOf.get(b.part_no) ?? 0, metToday: todayOf.get(b.part_no) ?? 0, lastMargin: last ? last.margin : null,
          // spec dash-menu-text D2: the Map's Strong / Moderate / Weak (admin setting, else worked out).
          strength: sOf(b.part_no, b.strength_set).strength,
        };
      });
      return { booths: out, days: days.rows.map((d) => ({ booth: d.part_no, day: d.day, contacted: d.contacted })) };
    });
  });

  app.get('/v1/m/:mid/booth-table', async (req) => {
    const { m, pool } = await admin(req);
    const q = parse(z.object({ zone: Uuid.optional() }), req.query);
    const workers = await workersByBooth(m);
    const sOf = await strengthOf(pool, m);
    const ac = await areaCols(pool, m.acNo);
    return inParty(pool, m.partyId, async (c) => {
      const params: unknown[] = [m.partyId, m.acNo];
      const scope = scopeSql(params, q.zone);
      const r = await c.query<Counters & { part_no: number; name: string; strength: string | null; zone: string | null; area: string | null; block: string | null; village: string | null }>(
        `SELECT s.*, b.name, b.${ac.en} AS area, b.block, b.locality AS village, bp.strength, z.name AS zone FROM stats_booth s JOIN booths b ON b.id = s.booth_id
           LEFT JOIN booth_party_info bp ON bp.party_id = s.party_id AND bp.booth_id = s.booth_id
           LEFT JOIN zone_booths zb ON zb.party_id = s.party_id AND zb.booth_id = s.booth_id LEFT JOIN zones z ON z.id = zb.zone_id
          WHERE s.party_id = $1 AND s.ac_no = $2${scope} ORDER BY s.part_no`, params);
      return r.rows.map((b) => ({
        no: b.part_no, name: b.name, zone: b.zone, area: b.area, block: b.block, village: b.village, ...sOf(b.part_no, b.strength), workers: workers.get(b.part_no) ?? 0,
        total: b.total, met: b.met, houses: b.houses, housesVisited: b.houses_visited, withMobile: b.with_mobile, our: b.our, target: b.target, opp: b.opp,
      }));
    });
  });

  app.put('/v1/m/:mid/booths/:no/strength', async (req) => {
    const { m, pool } = await admin(req);
    const { no } = parse(z.object({ mid: Uuid, no: PartNo }), req.params);
    const b = parse(z.object({ strength: z.enum(['S', 'M', 'W']) }), req.body);
    await inParty(pool, m.partyId, async (c) => {
      const booth = await c.query<{ id: string }>('SELECT id FROM booths WHERE ac_no = $1 AND part_no = $2', [m.acNo, no]);
      if (!booth.rowCount) throw notFound();
      await c.query(`INSERT INTO booth_party_info (party_id, booth_id, strength, updated_by) VALUES ($1,$2,$3,$4)
                     ON CONFLICT (party_id, booth_id) DO UPDATE SET strength = EXCLUDED.strength, updated_by = EXCLUDED.updated_by, updated_at = now()`,
        [m.partyId, booth.rows[0].id, b.strength, m.userId]);
    });
    return { ok: true };
  });

  /** spec real-demo-data B3: back to the worked-out strength. */
  app.delete('/v1/m/:mid/booths/:no/strength', async (req) => {
    const { m, pool } = await admin(req);
    const { no } = parse(z.object({ mid: Uuid, no: PartNo }), req.params);
    await inParty(pool, m.partyId, (c) => c.query(
      'DELETE FROM booth_party_info WHERE party_id = $1 AND booth_id IN (SELECT id FROM booths WHERE ac_no = $2 AND part_no = $3)', [m.partyId, m.acNo, no]));
    return { ok: true };
  });

  // ---------- Zones ----------
  app.get('/v1/m/:mid/zones', async (req) => {
    const { m, pool } = await admin(req, 'zones');
    return inParty(pool, m.partyId, async (c) => {
      const z = await c.query<{ id: string; number: number; name: string; booths: number[] | null }>(
        `SELECT z.id, z.number, z.name, array_agg(b.part_no ORDER BY b.part_no) FILTER (WHERE b.part_no IS NOT NULL) AS booths
           FROM zones z LEFT JOIN zone_booths zb ON zb.zone_id = z.id LEFT JOIN booths b ON b.id = zb.booth_id
          WHERE z.party_id = $1 AND z.ac_no = $2 GROUP BY z.id ORDER BY z.number`, [m.partyId, m.acNo]);
      const un = await c.query<{ part_no: number }>(
        `SELECT b.part_no FROM booths b WHERE b.ac_no = $2 AND b.deleted_at IS NULL
            AND NOT EXISTS (SELECT 1 FROM zone_booths zb WHERE zb.party_id = $1 AND zb.booth_id = b.id) ORDER BY b.part_no`, [m.partyId, m.acNo]);
      // spec zones-easy Z2/Z3: every booth with name, village and zone (the tick list), and met / total per zone.
      const all = await c.query<{ part_no: number; name: string; village: string | null; zone_id: string | null; total: number; met: number }>(
        `SELECT b.part_no, b.name, b.locality AS village, zb.zone_id, COALESCE(s.total, 0) AS total, COALESCE(s.met, 0) AS met
           FROM booths b LEFT JOIN zone_booths zb ON zb.party_id = $1 AND zb.booth_id = b.id
           LEFT JOIN stats_booth s ON s.party_id = $1 AND s.booth_id = b.id
          WHERE b.ac_no = $2 AND b.deleted_at IS NULL ORDER BY b.part_no`, [m.partyId, m.acNo]);
      const sums = new Map<string, { total: number; met: number }>();
      for (const b of all.rows) if (b.zone_id) { const x = sums.get(b.zone_id) ?? { total: 0, met: 0 }; x.total += b.total; x.met += b.met; sums.set(b.zone_id, x); }
      return {
        maxZones: m.maxZones, zoneCount: m.zoneCount,
        zones: z.rows.map((x) => ({ ...x, booths: x.booths ?? [], total: sums.get(x.id)?.total ?? 0, met: sums.get(x.id)?.met ?? 0 })),
        unassigned: un.rows.map((x) => x.part_no),
        allBooths: all.rows.map((b) => ({ no: b.part_no, name: b.name, village: b.village, zoneId: b.zone_id })),
      };
    });
  });

  app.put('/v1/m/:mid/zones/count', async (req) => {
    const { m, pool } = await admin(req, 'zones');
    const { count } = parse(z.object({ count: z.number().int().min(1) }), req.body);
    if (count > m.maxZones) throw invalid('zones_over_max', `You can use at most ${m.maxZones} zones.`);
    await inParty(pool, m.partyId, async (c) => {
      await c.query('DELETE FROM zones WHERE party_id = $1 AND ac_no = $2 AND number > $3', [m.partyId, m.acNo, count]);
      for (let n = 1; n <= count; n++) {
        await c.query('INSERT INTO zones (party_id, ac_no, number, name) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [m.partyId, m.acNo, n, `Z${n}`]);
      }
    });
    await core.query('UPDATE party_constituencies SET zone_count = $2, updated_at = now() WHERE id = $1', [m.partyAcId, count]);
    await audit({ actor: m.userId, role: actorRole(m), action: 'zones.count', partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo, details: { from: m.zoneCount, to: count } });
    return { ok: true, zoneCount: count };
  });

  /** spec zones-easy Z1: split all booths into `count` zones of equal size, in booth-number order (replaces the zones). */
  app.post('/v1/m/:mid/zones/split', async (req) => {
    const { m, pool } = await admin(req, 'zones');
    const { count } = parse(z.object({ count: z.number().int().min(1).max(50) }), req.body);
    if (count > m.maxZones) throw invalid('zones_over_max', `You can use at most ${m.maxZones} zones.`);
    await inParty(pool, m.partyId, async (c) => {
      const old = await c.query<{ number: number; name: string }>('SELECT number, name FROM zones WHERE party_id = $1 AND ac_no = $2', [m.partyId, m.acNo]);
      const names = new Map(old.rows.map((x) => [x.number, x.name]));
      await c.query('DELETE FROM zone_booths WHERE party_id = $1 AND booth_id IN (SELECT id FROM booths WHERE ac_no = $2)', [m.partyId, m.acNo]);
      await c.query('DELETE FROM zones WHERE party_id = $1 AND ac_no = $2 AND number > $3', [m.partyId, m.acNo, count]);
      const ids: string[] = [];
      for (let n = 1; n <= count; n++) {
        const r = await c.query<{ id: string }>(
          `INSERT INTO zones (party_id, ac_no, number, name) VALUES ($1,$2,$3,$4)
           ON CONFLICT (party_id, ac_no, number) DO UPDATE SET name = zones.name RETURNING id`, [m.partyId, m.acNo, n, names.get(n) ?? `Z${n}`]);
        ids.push(r.rows[0].id);
      }
      const booths = await c.query<{ id: string }>('SELECT id FROM booths WHERE ac_no = $1 AND deleted_at IS NULL ORDER BY part_no', [m.acNo]);
      const per = Math.ceil(booths.rows.length / count) || 1;
      for (let i = 0; i < booths.rows.length; i++) {
        await c.query('INSERT INTO zone_booths (party_id, booth_id, zone_id) VALUES ($1,$2,$3)', [m.partyId, booths.rows[i].id, ids[Math.min(count - 1, Math.floor(i / per))]]);
      }
    });
    await core.query('UPDATE party_constituencies SET zone_count = $2, updated_at = now() WHERE id = $1', [m.partyAcId, count]);
    await audit({ actor: m.userId, role: actorRole(m), action: 'zones.split', partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo, details: { count } });
    return { ok: true, zoneCount: count };
  });

  /** spec zones-easy Z2: delete one zone; its booths become "without a zone"; later zones move up one number (names kept). */
  app.delete('/v1/m/:mid/zones/:zoneId', async (req) => {
    const { m, pool } = await admin(req, 'zones');
    const { zoneId } = parse(z.object({ mid: Uuid, zoneId: Uuid }), req.params);
    let count = 0;
    await inParty(pool, m.partyId, async (c) => {
      const d = await c.query<{ number: number }>('DELETE FROM zones WHERE id = $1 AND party_id = $2 AND ac_no = $3 RETURNING number', [zoneId, m.partyId, m.acNo]);
      if (!d.rowCount) throw notFound('zone_not_found');
      await c.query('DELETE FROM zone_booths WHERE party_id = $1 AND zone_id = $2', [m.partyId, zoneId]);
      const rest = await c.query<{ id: string }>('SELECT id FROM zones WHERE party_id = $1 AND ac_no = $2 ORDER BY number', [m.partyId, m.acNo]);
      // renumber in two steps so the UNIQUE (party, ac, number) never clashes
      await c.query('UPDATE zones SET number = number + 1000 WHERE party_id = $1 AND ac_no = $2', [m.partyId, m.acNo]);
      for (let i = 0; i < rest.rows.length; i++) await c.query('UPDATE zones SET number = $2 WHERE id = $1', [rest.rows[i].id, i + 1]);
      count = rest.rows.length;
    });
    await core.query('UPDATE party_constituencies SET zone_count = $2, updated_at = now() WHERE id = $1', [m.partyAcId, count]);
    await audit({ actor: m.userId, role: actorRole(m), action: 'zones.delete', partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo, details: { zoneId } });
    return { ok: true, zoneCount: count };
  });

  app.patch('/v1/m/:mid/zones/:zoneId', async (req) => {
    const { m, pool } = await admin(req, 'zones');
    const { zoneId } = parse(z.object({ mid: Uuid, zoneId: Uuid }), req.params);
    const b = parse(z.object({ name: z.string().trim().min(1).max(40) }), req.body);
    await inParty(pool, m.partyId, (c) => c.query('UPDATE zones SET name = $3 WHERE id = $1 AND party_id = $2', [zoneId, m.partyId, b.name]));
    return { ok: true };
  });

  app.put('/v1/m/:mid/zones/booths', async (req) => {
    const { m, pool } = await admin(req, 'zones');
    const b = parse(z.object({ booths: z.array(PartNo).min(1).max(500), zoneId: Uuid.nullable() }), req.body);
    await inParty(pool, m.partyId, async (c) => {
      if (b.zoneId) {
        const z0 = await c.query('SELECT 1 FROM zones WHERE id = $1 AND party_id = $2 AND ac_no = $3', [b.zoneId, m.partyId, m.acNo]);
        if (!z0.rowCount) throw notFound('zone_not_found');
      }
      const ids = await c.query<{ id: string }>('SELECT id FROM booths WHERE ac_no = $1 AND part_no = ANY($2::smallint[])', [m.acNo, b.booths]);
      for (const { id } of ids.rows) {
        if (b.zoneId) await c.query(`INSERT INTO zone_booths (party_id, booth_id, zone_id) VALUES ($1,$2,$3) ON CONFLICT (party_id, booth_id) DO UPDATE SET zone_id = EXCLUDED.zone_id`, [m.partyId, id, b.zoneId]);
        else await c.query('DELETE FROM zone_booths WHERE party_id = $1 AND booth_id = $2', [m.partyId, id]);
      }
    });
    await audit({ actor: m.userId, role: actorRole(m), action: 'zones.booths', partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo, details: { booths: b.booths.length } });
    return { ok: true };
  });

  // ---------- Team ----------
  app.get('/v1/m/:mid/team', async (req) => {
    const { m, pool } = await admin(req);
    const q = parse(z.object({ status: z.enum(['pending', 'approved', 'rejected']).default('approved'), q: z.string().trim().max(40).optional() }), req.query);
    const params: unknown[] = [m.partyAcId, q.status];
    let search = '';
    if (q.q) { params.push(`%${q.q.replace(/[%_\\]/g, '\\$&')}%`); search = ` AND (u.name ILIKE $3 OR u.mobile LIKE $3)`; }
    const r = await core.query<{ id: string; user_id: string; name: string; mobile: string; epic: string | null; role: string; status: string; requested_at: Date; reject_reason: string | null; booths: number[]; last_sync_at: Date | null; unsent: number | null; paused: boolean; paused_by: string | null }>(
      `SELECT ms.id, u.id AS user_id, u.name, u.mobile, u.epic, ms.role, ms.status, ms.requested_at, ms.reject_reason, ms.last_sync_at, ms.unsent, ms.paused, ms.paused_by,
              COALESCE(array_agg(mb.part_no ORDER BY mb.part_no) FILTER (WHERE mb.part_no IS NOT NULL), '{}') AS booths
         FROM memberships ms JOIN users u ON u.id = ms.user_id LEFT JOIN membership_booths mb ON mb.membership_id = ms.id
        WHERE ms.party_constituency_id = $1 AND ms.status = $2${search}
        GROUP BY ms.id, u.id ORDER BY ms.role, u.name`, params);
    const activity = await inParty(pool, m.partyId, (c) => c.query<{ user_id: string; total: number; today: number }>(
      `SELECT user_id, count(DISTINCT voter_id)::int AS total,
              count(DISTINCT voter_id) FILTER (WHERE at >= date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')::int AS today
         FROM contact_events WHERE party_id = $1 AND ac_no = $2 AND user_id = ANY($3::uuid[]) GROUP BY user_id`,
      [m.partyId, m.acNo, r.rows.map((x) => x.user_id)]));
    const act = new Map(activity.rows.map((a) => [a.user_id, a]));
    return r.rows.map((x) => ({
      membershipId: x.id, userId: x.user_id, name: x.name, mobile: x.mobile, epic: x.epic, role: x.role, status: x.status,
      requestedAt: x.requested_at, rejectReason: x.reject_reason, booths: x.booths,
      contactedToday: act.get(x.user_id)?.today ?? 0, contactedTotal: act.get(x.user_id)?.total ?? 0,
      lastSyncAt: x.last_sync_at ? x.last_sync_at.toISOString() : null, unsent: x.unsent ?? 0,
      paused: x.paused, pausedBy: x.paused ? x.paused_by : null,
    }));
  });

  /** spec volunteer-summary B1: what one approved member of this team has done (counts only). */
  app.get('/v1/m/:mid/team/:membershipId/summary', async (req) => {
    const { m, pool } = await admin(req, 'vsummary');
    const { membershipId } = parse(z.object({ mid: Uuid, membershipId: Uuid }), req.params);
    const q = parse(z.object({ range: z.enum(RANGES).default('7d') }), req.query);
    return volunteerSummary(pool, m, membershipId, q.range);
  });

  app.post('/v1/m/:mid/team/:membershipId/approve', async (req) => {
    const { m } = await admin(req);
    const { membershipId } = parse(z.object({ mid: Uuid, membershipId: Uuid }), req.params);
    const b = parse(z.object({ booths: z.array(PartNo).min(1).max(ADMIN_MAX_BOOTHS) }), req.body); // spec admin-booths AB14 (was 20)
    await approveVolunteer(m, membershipId, b.booths, { userId: m.userId, role: actorRole(m) });
    return { ok: true };
  });

  app.post('/v1/m/:mid/team/:membershipId/reject', async (req) => {
    const { m } = await admin(req);
    const { membershipId } = parse(z.object({ mid: Uuid, membershipId: Uuid }), req.params);
    const b = parse(z.object({ reason: z.string().trim().min(2).max(200) }), req.body);
    await rejectVolunteer(m, membershipId, b.reason, { userId: m.userId, role: actorRole(m) });
    return { ok: true };
  });

  // ---------- spec admin-booths: an admin changes a volunteer's booths (AB2, AB3, AB7, AB11, AB12, AB14–AB16) ----------
  /** AB15: an approved volunteer of this admin's own team (never an admin, never another team). */
  const teamVolunteer = async (m: Membership, membershipId: string) => {
    const r = await core.query<{ user_id: string; role: string; status: string; paused: boolean; paused_by: string | null; unsent: number | null; last_sync_at: Date | null; booths: number[] }>(
      `SELECT ms.user_id, ms.role, ms.status, ms.paused, ms.paused_by, ms.unsent, ms.last_sync_at,
              COALESCE(array_agg(mb.part_no ORDER BY mb.part_no) FILTER (WHERE mb.part_no IS NOT NULL), '{}') AS booths
         FROM memberships ms LEFT JOIN membership_booths mb ON mb.membership_id = ms.id
        WHERE ms.id = $1 AND ms.party_constituency_id = $2 GROUP BY ms.id`, [membershipId, m.partyAcId]);
    const t = r.rows[0];
    if (!t || t.status !== 'approved') throw notFound();
    if (t.role !== 'volunteer') throw new ApiError(403, 'volunteers_only', 'Only volunteers have booths to change here.');
    return t;
  };

  app.get('/v1/m/:mid/team/:membershipId/booths', async (req) => {
    const { m, pool } = await admin(req, 'editBooths');
    const { membershipId } = parse(z.object({ mid: Uuid, membershipId: Uuid }), req.params);
    const t = await teamVolunteer(m, membershipId);
    // AB12: open tasks this person can see, with their booths (null = whole assembly), so the sheet can say which a removal takes away.
    const tasks = await inParty(pool, m.partyId, (c) => c.query<{ id: string; kind: string; custom_name: string | null; scope: string; parts: number[] | null }>(
      `SELECT d.id, d.kind, d.custom_name, d.scope,
              (SELECT array_agg(DISTINCT b.part_no ORDER BY b.part_no) FROM drive_scope s
                 LEFT JOIN zone_booths zb ON zb.zone_id = s.zone_id
                 JOIN booths b ON b.id = COALESCE(s.booth_id, zb.booth_id)
                WHERE s.drive_id = d.id) AS parts
         FROM drives d
        WHERE d.party_id = $1 AND d.ac_no = $2 AND d.deleted_at IS NULL AND d.ends_on >= current_date
          AND (d.assign <> 'selected' OR EXISTS (SELECT 1 FROM drive_assignees a WHERE a.drive_id = d.id AND a.user_id = $3))
        ORDER BY d.ends_on`, [m.partyId, m.acNo, t.user_id]));
    return {
      booths: t.booths, unsent: t.unsent ?? 0, lastSyncAt: t.last_sync_at ? t.last_sync_at.toISOString() : null,
      tasks: tasks.rows
        .map((d) => ({ id: d.id, name: d.kind === 'other' ? d.custom_name ?? 'Other' : DRIVE_NAMES[d.kind] ?? d.kind, parts: d.scope === 'all' ? null : d.parts ?? [] }))
        .filter((d) => d.parts === null || d.parts.some((p) => t.booths.includes(p))),
    };
  });

  app.put('/v1/m/:mid/team/:membershipId/booths', async (req) => {
    const { m } = await admin(req, 'editBooths');
    const { membershipId } = parse(z.object({ mid: Uuid, membershipId: Uuid }), req.params);
    // AB7: at least one booth; AB14: at most ADMIN_MAX_BOOTHS; AB16: `before` = the list the sheet started from (required).
    const b = parse(z.object({ booths: z.array(PartNo).min(1, 'Pick at least one booth').max(ADMIN_MAX_BOOTHS), before: z.array(PartNo).max(1000) }).strict(), req.body);
    const t = await teamVolunteer(m, membershipId);
    const by = actorRole(m);
    if (t.paused && t.paused_by === 'super_admin' && by !== 'super_admin') throw new ApiError(403, 'paused_by_provider', 'Your provider disabled this volunteer. Contact your provider.');
    await checkBoothsExist(m.stateCode, m.acNo, b.booths);
    const ch = await setBooths(membershipId, b.booths, m.userId, { before: b.before });
    await audit({ actor: m.userId, role: by, action: 'member.booths', partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo, entity: 'membership', entityId: membershipId,
      details: { before: ch.before, after: ch.after, added: ch.added, removed: ch.removed } });
    await tellBooths(t.user_id, ch, m.partyAcId); // AB2
    return { booths: ch.after, added: ch.added, removed: ch.removed };
  });

  /** spec disable-volunteer D1/D2: disable / enable a volunteer of this team. */
  app.patch('/v1/m/:mid/team/:membershipId/access', async (req) => {
    const { m } = await admin(req);
    const { membershipId } = parse(z.object({ mid: Uuid, membershipId: Uuid }), req.params);
    const b = parse(z.object({ paused: z.boolean() }).strict(), req.body);
    const by = actorRole(m);
    const cur = await core.query<{ role: string; paused: boolean; paused_by: string | null }>(
      'SELECT role, paused, paused_by FROM memberships WHERE id = $1 AND party_constituency_id = $2', [membershipId, m.partyAcId]);
    const t = cur.rows[0];
    if (!t) throw notFound();
    if (t.role !== 'volunteer') throw new ApiError(403, 'volunteers_only', 'Only volunteers can be disabled here.');
    if (t.paused && t.paused_by === 'super_admin' && by !== 'super_admin') throw new ApiError(403, 'paused_by_provider', 'Your provider disabled this volunteer. Contact your provider.');
    await core.query(`UPDATE memberships SET paused = $2, paused_by = CASE WHEN $2 THEN $3 END, updated_at = now() WHERE id = $1`, [membershipId, b.paused, by]);
    await audit({ actor: m.userId, role: by, action: b.paused ? 'member.pause' : 'member.unpause', partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo, entity: 'membership', entityId: membershipId });
    return { paused: b.paused, pausedBy: b.paused ? by : null };
  });

  // ---------- Home banner (spec onboarding-branding OB8) ----------
  app.post('/v1/m/:mid/banner', async (req) => {
    const { m } = await admin(req);
    const url = await saveImage(req, 2 * 1024 * 1024);
    await core.query('UPDATE party_constituencies SET banner_url = $2, updated_at = now() WHERE id = $1', [m.partyAcId, url]);
    await audit({ actor: m.userId, role: actorRole(m), action: 'customer.banner_set', partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo, entity: 'party_ac', entityId: m.partyAcId });
    return { url };
  });

  app.delete('/v1/m/:mid/banner', async (req) => {
    const { m } = await admin(req);
    await core.query('UPDATE party_constituencies SET banner_url = NULL, updated_at = now() WHERE id = $1', [m.partyAcId]);
    await audit({ actor: m.userId, role: actorRole(m), action: 'customer.banner_remove', partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo, entity: 'party_ac', entityId: m.partyAcId });
    return { ok: true };
  });

  // ---------- Leader (candidate) photo (spec leader-photo LP2): one team photo, any team admin sets or removes it ----------
  app.post('/v1/m/:mid/leader-photo', async (req) => {
    const { m } = await admin(req);
    const url = await saveImage(req, 1024 * 1024);
    await core.query('UPDATE party_constituencies SET candidate_photo_url = $2, updated_at = now() WHERE id = $1', [m.partyAcId, url]);
    await audit({ actor: m.userId, role: actorRole(m), action: 'customer.leader_photo_set', partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo, entity: 'party_ac', entityId: m.partyAcId });
    return { url };
  });

  app.delete('/v1/m/:mid/leader-photo', async (req) => {
    const { m } = await admin(req);
    await core.query('UPDATE party_constituencies SET candidate_photo_url = NULL, updated_at = now() WHERE id = $1', [m.partyAcId]);
    await audit({ actor: m.userId, role: actorRole(m), action: 'customer.leader_photo_remove', partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo, entity: 'party_ac', entityId: m.partyAcId });
    return { ok: true };
  });

  // ---------- Join code ----------
  // spec booth-issues-events-colours A4/B1: one fixed code per team, readable by every admin; only the super-admin replaces it.
  const activeCode = `SELECT id, code_hash, code_enc FROM join_codes
                       WHERE party_constituency_id = $1 AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now())
                       ORDER BY created_at DESC LIMIT 1`;
  app.get('/v1/m/:mid/join-code', async (req) => {
    const { m } = await admin(req);
    const r = await core.query<{ code_enc: string | null }>(activeCode, [m.partyAcId]);
    const x = r.rows[0];
    return { code: x ? openCode(x.code_enc) : null, exists: !!x };
  });

  app.post('/v1/m/:mid/join-code', async (req) => {
    const { m } = await admin(req);
    const code = newCode();
    const c = await core.connect();
    let replaced = false;
    try {
      await c.query('BEGIN');
      await c.query('SELECT 1 FROM party_constituencies WHERE id = $1 FOR UPDATE', [m.partyAcId]); // one writer per team
      const cur = await c.query(activeCode, [m.partyAcId]);
      if (cur.rowCount && !m.asSuperAdmin) throw conflict('code_exists', 'Only the super-admin can change the team code.');
      replaced = !!cur.rowCount;
      await c.query('UPDATE join_codes SET revoked_at = now() WHERE party_constituency_id = $1 AND revoked_at IS NULL', [m.partyAcId]);
      await c.query('INSERT INTO join_codes (party_constituency_id, code_hash, code_enc, hint, created_by) VALUES ($1,$2,$3,$4,$5)',
        [m.partyAcId, sha256(code), sealCode(code), code.slice(-2), m.userId]);
      await c.query('COMMIT');
    } catch (e) {
      await c.query('ROLLBACK').catch(() => undefined);
      throw e;
    } finally {
      c.release();
    }
    await audit({ actor: m.userId, role: actorRole(m), action: replaced ? 'joincode.replace' : 'joincode.new', partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo });
    return { code };
  });

  // B1: a code made before codes were kept: the phone that made it sends it once; stored only if the hash matches.
  app.put('/v1/m/:mid/join-code', async (req) => {
    const { m } = await admin(req);
    const b = parse(z.object({ code: z.string().trim().min(4).max(20) }).strict(), req.body);
    const code = b.code.toUpperCase();
    const r = await core.query<{ id: string; code_hash: string; code_enc: string | null }>(activeCode, [m.partyAcId]);
    const x = r.rows[0];
    if (!x || x.code_hash !== sha256(code)) throw conflict('code_mismatch', 'This is not the team code.');
    if (!x.code_enc) await core.query('UPDATE join_codes SET code_enc = $2 WHERE id = $1 AND code_enc IS NULL', [x.id, sealCode(code)]);
    return { code };
  });

  // ---------- Drives ----------
  app.get('/v1/m/:mid/drives', async (req) => {
    const { m, pool } = await admin(req, 'tasks');
    const ac = await areaCols(pool, m.acNo); // spec dec06-fixes I1
    return inParty(pool, m.partyId, async (c) => {
      const d = await c.query<{ id: string; kind: string; custom_name: string | null; segment: Segment; starts_on: string; ends_on: string; scope: string; scope_kind: string | null; scope_names: string[] }>(
        `SELECT id, kind, custom_name, segment, to_char(starts_on, 'YYYY-MM-DD') AS starts_on, to_char(ends_on, 'YYYY-MM-DD') AS ends_on, scope, scope_kind, scope_names, progress_mode
           FROM drives WHERE party_id = $1 AND ac_no = $2 AND deleted_at IS NULL ORDER BY starts_on DESC`, [m.partyId, m.acNo]);
      const out = [];
      // spec drive-places D2: what the task was set for (older tasks: their scope only).
      for (const x of d.rows) out.push({ ...(await driveProgress(c, m, ac.en, x)), scopeKind: x.scope_kind ?? (x.scope === 'all' ? 'all' : x.scope), scopeNames: x.scope_names ?? [] });
      // spec task-visits V3: names for the by-volunteer counts (users live in the core database)
      const ids = [...new Set(out.flatMap((x) => x.byVolunteer.map((v) => v.userId)))];
      const names = ids.length ? new Map((await core.query<{ id: string; name: string }>('SELECT id, name FROM users WHERE id = ANY($1::uuid[])', [ids])).rows.map((u) => [u.id, u.name])) : new Map<string, string>();
      for (const x of out) x.byVolunteer = x.byVolunteer.map((v) => ({ ...v, name: names.get(v.userId) || '—' })).sort((a, b) => b.visits - a.visits);
      return out;
    });
  });

  // spec drive-places D1: the place lists for the task form (same as Surnames / Trend).
  app.get('/v1/m/:mid/places', async (req) => {
    const { m, pool } = await admin(req);
    return surnamePlaces(pool, m);
  });

  // spec drive-places D3: booths already in a running task of this type for these dates (the form greys them).
  app.get('/v1/m/:mid/drives/covered', async (req) => {
    const { m, pool } = await admin(req, 'tasks');
    const q = parse(z.object({ kind: DriveKind, customName: z.string().trim().max(60).optional(), startsOn: DateStr, endsOn: DateStr }), req.query);
    const cov = await inParty(pool, m.partyId, (c) => coveredBooths(c, m, q.kind, q.customName ?? null, q.startsOn, q.endsOn));
    return { booths: [...cov.entries()].sort((a, b) => a[0] - b[0]).map(([no, x]) => ({ no, task: x.task, endsOn: x.endsOn })) };
  });

  app.post('/v1/m/:mid/drives', async (req) => {
    const { m, pool } = await admin(req, 'tasks');
    const Name = z.string().trim().min(1).max(120);
    const b = parse(z.object({
      kind: DriveKind,
      customName: z.string().trim().min(2).max(60).optional(),
      segment: z.object({ gender: z.enum(['M', 'F', 'T']).optional(), ageMin: z.number().int().min(18).max(120).optional(), ageMax: z.number().int().min(18).max(120).optional() }).optional(),
      startsOn: DateStr, endsOn: DateStr,
      // spec drive-places D1: whole assembly or several zones / blocks / areas / booths
      scope: z.enum(['all', 'zones', 'blocks', 'areas', 'booths']),
      zoneIds: z.array(z.string().trim().max(60)).max(50).optional(),
      blocks: z.array(Name).max(500).optional(),
      areas: z.array(Name).max(500).optional(),
      booths: z.array(PartNo).max(500).optional(),
    }).refine((x) => x.kind !== 'other' || !!x.customName, 'Type a name for "Other"').refine((x) => x.endsOn >= x.startsOn, 'End date is before the start date'), req.body);
    const segment = b.kind === 'other' ? b.segment ?? {} : DRIVE_SEGMENTS[b.kind];
    const KIND = { zones: 'zone', blocks: 'block', areas: 'area', booths: 'booth' } as const;
    const keys = b.scope === 'zones' ? b.zoneIds ?? [] : b.scope === 'blocks' ? b.blocks ?? [] : b.scope === 'areas' ? b.areas ?? [] : b.scope === 'booths' ? (b.booths ?? []).map(String) : [];
    if (b.scope !== 'all' && !keys.length) throw invalid('scope_empty', 'Pick at least one place.');
    // D2: places → booths now (later zone / booth-data changes cannot empty the task); D3-a: each booth once.
    const all = (await pool.query<{ part_no: number }>('SELECT part_no FROM booths WHERE ac_no = $1 AND deleted_at IS NULL ORDER BY part_no', [m.acNo])).rows.map((x) => x.part_no);
    const picked = b.scope === 'all' ? all : (await partsOf(pool, m, KIND[b.scope], keys) ?? []).filter((p) => all.includes(p));
    const parts = [...new Set(picked)].sort((x, y) => x - y);
    if (!parts.length) throw invalid('scope_empty', 'Pick at least one place.');
    const names = b.scope === 'zones'
      ? await inParty(pool, m.partyId, async (c) => {
        const z0 = await c.query<{ id: string; name: string }>('SELECT id::text, name FROM zones WHERE party_id = $1 AND ac_no = $2 AND id::text = ANY($3::text[]) ORDER BY number', [m.partyId, m.acNo, keys]);
        return [...z0.rows.map((x) => x.name), ...(keys.includes('none') ? ['No zone'] : [])];
      })
      : b.scope === 'booths' ? parts.map(String) : b.scope === 'all' ? [] : [...new Set(keys.map((k) => k.trim()))];
    const out = await inParty(pool, m.partyId, async (c) => {
      // D3-b: one create at a time per assembly, then leave out booths a running task of this type already covers.
      await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`drive:${m.partyId}:${m.acNo}`]);
      const cov = await coveredBooths(c, m, b.kind, b.customName ?? null, b.startsOn, b.endsOn);
      const leftOut = parts.filter((p) => cov.has(p));
      const keep = parts.filter((p) => !cov.has(p));
      if (!keep.length) throw conflict('already_covered', 'This task already runs in all these booths for these dates.');
      const whole = b.scope === 'all' && !leftOut.length;
      const r = await c.query<{ id: string }>(
        `INSERT INTO drives (party_id, ac_no, kind, custom_name, segment, starts_on, ends_on, scope, created_by, scope_kind, scope_names)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
        [m.partyId, m.acNo, b.kind, b.kind === 'other' ? b.customName : null, JSON.stringify(segment), b.startsOn, b.endsOn, whole ? 'all' : 'booths', m.userId, b.scope, names]);
      const did = r.rows[0].id;
      if (!whole) await c.query('INSERT INTO drive_scope (drive_id, booth_id) SELECT $1, id FROM booths WHERE ac_no = $2 AND part_no = ANY($3::smallint[]) AND deleted_at IS NULL', [did, m.acNo, keep]);
      return { id: did, leftOut, keep: whole ? null : keep };
    });
    await audit({ actor: m.userId, role: actorRole(m), action: 'drive.create', partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo, entity: 'drive', entityId: out.id, details: { scope: b.scope, booths: out.keep?.length ?? 'all', leftOut: out.leftOut.length } });
    // spec web-house-task-ist T1: the volunteers of the task's booths get an in-app notice + phone notification (tap → Tasks).
    const to = (await core.query<{ user_id: string }>(
      `SELECT DISTINCT ms.user_id FROM memberships ms JOIN membership_booths mb ON mb.membership_id = ms.id
        WHERE ms.party_constituency_id = $1 AND ms.status = 'approved' AND ms.role = 'volunteer' AND NOT COALESCE(ms.paused, false) AND NOT mb.requested
          AND ($2::smallint[] IS NULL OR mb.part_no = ANY($2::smallint[]))`, [m.partyAcId, out.keep])).rows.map((x) => x.user_id);
    await notify(to, 'task_new', { name: b.kind === 'other' ? b.customName ?? '' : DRIVE_NAMES[b.kind], end: b.endsOn }, m.partyAcId);
    return { id: out.id, leftOut: out.leftOut, booths: out.keep?.length ?? parts.length };
  });

  app.delete('/v1/m/:mid/drives/:driveId', async (req) => {
    const { m, pool } = await admin(req, 'tasks');
    const { driveId } = parse(z.object({ mid: Uuid, driveId: Uuid }), req.params);
    await inParty(pool, m.partyId, (c) => c.query('UPDATE drives SET deleted_at = now() WHERE id = $1 AND party_id = $2', [driveId, m.partyId]));
    await audit({ actor: m.userId, role: actorRole(m), action: 'drive.delete', partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo, entity: 'drive', entityId: driveId });
    return { ok: true };
  });

  // ---------- Polling day ----------
  app.get('/v1/m/:mid/poll', async (req) => {
    const { m, pool } = await admin(req, 'poll');
    return inParty(pool, m.partyId, async (c) => {
      const tot = (await c.query<Counters>(`SELECT ${SUMS} FROM stats_booth s WHERE s.party_id = $1 AND s.ac_no = $2`, [m.partyId, m.acNo])).rows[0];
      const zones = await c.query<{ name: string; total: number; voted: number }>(
        `SELECT z.name, COALESCE(sum(s.total), 0)::int AS total, COALESCE(sum(s.voted), 0)::int AS voted FROM zones z
           LEFT JOIN zone_booths zb ON zb.zone_id = z.id LEFT JOIN stats_booth s ON s.party_id = z.party_id AND s.booth_id = zb.booth_id
          WHERE z.party_id = $1 AND z.ac_no = $2 GROUP BY z.id ORDER BY z.number`, [m.partyId, m.acNo]);
      const booths = await c.query<{ part_no: number; name: string; total: number; voted: number; our: number; our_voted: number; help_needed: number; help_voted: number }>(
        `SELECT s.part_no, b.name, s.total, s.voted, s.our, s.our_voted, s.help_needed, s.help_voted FROM stats_booth s JOIN booths b ON b.id = s.booth_id
          WHERE s.party_id = $1 AND s.ac_no = $2 ORDER BY (s.voted::float / NULLIF(s.total, 0)) NULLS FIRST, s.part_no`, [m.partyId, m.acNo]);
      const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
      return {
        total: tot.total, voted: tot.voted, pct: pct(tot.voted, tot.total),
        notVoted: { our: tot.our - tot.our_voted, target: tot.target - tot.target_voted, opp: tot.opp - tot.opp_voted },
        helpPending: tot.help_needed - tot.help_voted,
        zones: zones.rows.map((z) => ({ name: z.name, total: z.total, voted: z.voted, pct: pct(z.voted, z.total) })),
        booths: booths.rows.map((b) => ({ no: b.part_no, name: b.name, total: b.total, voted: b.voted, pct: pct(b.voted, b.total), ourNotVoted: b.our - b.our_voted, helpPending: b.help_needed - b.help_voted })),
      };
    });
  });

  // ---------- Map ----------
  app.get('/v1/m/:mid/map', async (req) => {
    const { m, pool } = await admin(req, 'map');
    const sOf = await strengthOf(pool, m);
    const vols = await volunteersByBooth(m);
    return inParty(pool, m.partyId, async (c) => {
      // spec trend-meetings-places B5: completed meetings set for each booth (end time passed, not cancelled).
      // spec phones-meetings-search A2: + upcoming (end not passed); cancelled / deleted never count.
      const met = await c.query<{ part_no: number; done: number; next: number }>(
        `SELECT part_no, count(*) FILTER (WHERE ends_at <= now())::int AS done, count(*) FILTER (WHERE ends_at > now())::int AS next
           FROM team_events WHERE party_ac_id = $1 AND place_level = 'booth' AND deleted_at IS NULL AND removed_at IS NULL GROUP BY part_no`, [m.partyAcId]);
      const done = new Map(met.rows.map((x) => [x.part_no, x.done]));
      const next = new Map(met.rows.map((x) => [x.part_no, x.next]));
      const r = await c.query<{ part_no: number; name: string; lat: string | null; lng: string | null; total: number; met: number; our: number; target: number; opp: number; strength: string | null; zone: string | null }>(
        `SELECT b.part_no, b.name, b.lat, b.lng, COALESCE(s.total, 0) AS total, COALESCE(s.met, 0) AS met, COALESCE(s.our, 0) AS our, COALESCE(s.target, 0) AS target, COALESCE(s.opp, 0) AS opp,
                bp.strength, z.name AS zone
           FROM booths b LEFT JOIN stats_booth s ON s.party_id = $1 AND s.booth_id = b.id
           LEFT JOIN booth_party_info bp ON bp.party_id = $1 AND bp.booth_id = b.id
           LEFT JOIN zone_booths zb ON zb.party_id = $1 AND zb.booth_id = b.id LEFT JOIN zones z ON z.id = zb.zone_id
          WHERE b.ac_no = $2 AND b.deleted_at IS NULL ORDER BY b.part_no`, [m.partyId, m.acNo]);
      // spec booth-map: + volunteers, first volunteer to call, last-result group (S won by 100+, M close, W lost by 100+).
      return r.rows.map((b) => {
        const v = vols.get(b.part_no);
        return {
          no: b.part_no, name: b.name, lat: b.lat ? Number(b.lat) : null, lng: b.lng ? Number(b.lng) : null, total: b.total, met: b.met, our: b.our, target: b.target, opp: b.opp,
          ...sOf(b.part_no, b.strength), zone: b.zone, pct: b.total ? Math.round((b.met / b.total) * 1000) / 10 : 0,
          workers: v?.n ?? 0, contact: v ? { name: v.name, mobile: v.mobile } : null, result: sOf.auto.get(b.part_no) ?? null,
          last: sOf.last.get(b.part_no) ?? null, meetingsDone: done.get(b.part_no) ?? 0, meetingsNext: next.get(b.part_no) ?? 0,
        };
      });
    });
  });

  // Branding moved to the super-admin (spec customer-cms CD2): no admin settings routes.

  /** C9 vote trace for this party in this AC: by EPIC, or booth + serial no. */
  app.get('/v1/m/:mid/trace', async (req) => {
    const { m } = await admin(req, 'trace');
    const q = parse(z.object({ epic: z.string().trim().min(3).max(20).optional(), booth: z.coerce.number().int().min(1).max(999).optional(), sno: z.coerce.number().int().min(1).max(5000).optional() }), req.query);
    if (q.epic) return traceVoter(m.stateCode, m.acNo, { epic: q.epic }, m.partyId);
    if (q.booth && q.sno) return traceVoter(m.stateCode, m.acNo, { booth: q.booth, sno: q.sno }, m.partyId);
    throw invalid('trace_query', 'Enter the EPIC number, or booth and serial number.');
  });

  /** spec bilingual-roll U6/U9: the roll in use, new voters, and voters not in the latest roll. */
  // spec usability-r2 A2 + surnames-places: surnames with counts for the whole assembly or several places of one kind.
  // Aggregates only. The list stops at 3,000 surnames; `voters` counts everyone in the place.
  const SurnamePlace = z.object({
    kind: z.enum(PLACE_KINDS).optional(),
    keys: z.union([z.string().trim().max(120), z.array(z.string().trim().max(120)).max(500)]).optional(),
    zone: Uuid.optional(), booth: PartNo.optional(), // app versions before surnames-places
  });
  const placeOf = (q: z.infer<typeof SurnamePlace>): { kind?: PlaceKind; keys: string[] } => {
    if (q.kind) return { kind: q.kind, keys: (Array.isArray(q.keys) ? q.keys : q.keys ? [q.keys] : []).filter(Boolean) };
    if (q.booth) return { kind: 'booth', keys: [String(q.booth)] };
    if (q.zone) return { kind: 'zone', keys: [q.zone] };
    return { keys: [] };
  };
  app.get('/v1/m/:mid/surnames', async (req) => {
    const { m, pool } = await admin(req, 'surnames');
    const place = placeOf(parse(SurnamePlace, req.query));
    const parts = await partsOf(pool, m, place.kind, place.keys);
    const list = await inParty(pool, m.partyId, (c) => surnameList(c, m, parts));
    return { ...list, places: await surnamePlaces(pool, m) };
  });

  // spec surnames-places A3: one surname (or none=1 for "No surname") booth by booth inside the place.
  app.get('/v1/m/:mid/surnames/booths', async (req) => {
    const { m, pool } = await admin(req, 'surnames');
    const q = parse(SurnamePlace.extend({ surname: z.string().trim().min(2).max(80).optional(), none: z.enum(['1', 'true']).optional() })
      .refine((x) => !!x.surname !== !!x.none, 'Give a surname or none=1'), req.query);
    const place = placeOf(q);
    const parts = await partsOf(pool, m, place.kind, place.keys);
    return inParty(pool, m.partyId, (c) => surnameBooths(c, m, parts, q.none ? null : q.surname!));
  });

  app.get('/v1/m/:mid/roll', async (req) => {
    const { m, pool } = await admin(req);
    const rv = await pool.query<{ kind: string; published_on: string | null; created_at: Date }>(
      `SELECT kind, to_char(published_on, 'YYYY-MM-DD') AS published_on, created_at FROM roll_versions WHERE ac_no = $1 AND is_current ORDER BY created_at DESC LIMIT 1`, [m.acNo]);
    const counts = await pool.query<{ not_in_roll: number; new_count: number }>(
      `SELECT count(*) FILTER (WHERE status = 'not_in_roll')::int AS not_in_roll, count(*) FILTER (WHERE is_new AND status IN ('active','added'))::int AS new_count
         FROM voters WHERE ac_no = $1`, [m.acNo]);
    const list = await pool.query<{ epic: string; name: string; name_local: string | null; part_no: number; sno: number }>(
      `SELECT epic, name, name_local, part_no, sno FROM voters WHERE ac_no = $1 AND status = 'not_in_roll' ORDER BY part_no, sno LIMIT 500`, [m.acNo]);
    const r = rv.rows[0];
    return {
      kind: r?.kind ?? null, publishedOn: r?.published_on ?? null, appliedAt: r?.created_at.toISOString() ?? null,
      notInRoll: counts.rows[0].not_in_roll, newCount: counts.rows[0].new_count,
      notInRollList: list.rows.map((x) => ({ epic: x.epic, name: x.name, nameLocal: x.name_local, booth: x.part_no, sno: x.sno })),
    };
  });
}

const DriveKind = z.enum(['women', 'first_time', 'young', 'target', 'our', 'senior', 'migrated', 'other']);

/**
 * spec drive-places D3: booths already in a running task of the same type (same kind; "Other" = same name, any case) whose
 * dates overlap [start, end] → booth number → that task's name and end day. A whole-assembly task covers every booth.
 */
async function coveredBooths(c: pg.PoolClient, m: Membership, kind: string, customName: string | null, start: string, end: string) {
  const r = await c.query<{ kind: string; custom_name: string | null; ends_on: string; scope: string; parts: number[] | null }>(
    `SELECT d.kind, d.custom_name, to_char(d.ends_on, 'YYYY-MM-DD') AS ends_on, d.scope,
            (SELECT array_agg(DISTINCT b.part_no) FROM drive_scope s LEFT JOIN zone_booths zb ON zb.zone_id = s.zone_id
               JOIN booths b ON b.id = COALESCE(s.booth_id, zb.booth_id) WHERE s.drive_id = d.id) AS parts
       FROM drives d
      WHERE d.party_id = $1 AND d.ac_no = $2 AND d.deleted_at IS NULL AND d.kind = $3
        AND (d.kind <> 'other' OR lower(trim(d.custom_name)) = lower(trim($4)))
        AND d.starts_on <= $6::date AND d.ends_on >= $5::date
      ORDER BY d.ends_on`, [m.partyId, m.acNo, kind, customName ?? '', start, end]);
  const out = new Map<number, { task: string; endsOn: string }>();
  let all: number[] | null = null;
  for (const d of r.rows) {
    const task = d.kind === 'other' ? d.custom_name ?? 'Other' : DRIVE_NAMES[d.kind];
    if (d.scope === 'all') all ??= (await c.query<{ part_no: number }>('SELECT part_no FROM booths WHERE ac_no = $1 AND deleted_at IS NULL', [m.acNo])).rows.map((x) => x.part_no);
    for (const p of d.scope === 'all' ? all ?? [] : d.parts ?? []) if (!out.has(p)) out.set(p, { task, endsOn: d.ends_on });
  }
  return out;
}

/** Drive progress: targeted = segment voters in scope; completed = of those, contacted within the drive dates. */
/** spec task-visits V3: how many of this task's voters each person met (visits; older tasks: contacts during the dates). */
async function volunteerCounts(c: pg.PoolClient, m: Membership, d: { id: string; segment: Segment; starts_on: string; ends_on: string }, visits: boolean) {
  if (visits) {
    const r = await c.query<{ user_id: string; n: number }>('SELECT user_id, count(*)::int AS n FROM drive_visits WHERE drive_id = $1 GROUP BY user_id', [d.id]);
    return r.rows.map((x) => ({ userId: x.user_id, name: '', visits: x.n }));
  }
  const params: unknown[] = [m.partyId, m.acNo, d.id, d.starts_on, d.ends_on];
  const seg = segmentSql(d.segment ?? {}, params);
  const r = await c.query<{ user_id: string; n: number }>(
    `SELECT ce.user_id, count(DISTINCT ce.voter_id)::int AS n
       FROM contact_events ce JOIN voters v ON v.ac_no = ce.ac_no AND v.id = ce.voter_id
       LEFT JOIN voter_contacts c ON c.party_id = $1 AND c.ac_no = v.ac_no AND c.voter_id = v.id
      WHERE ce.party_id = $1 AND ce.ac_no = $2 AND ce.at >= $4::date AND ce.at < $5::date + 1
        AND (NOT EXISTS (SELECT 1 FROM drive_scope s WHERE s.drive_id = $3)
             OR v.booth_id IN (SELECT COALESCE(s.booth_id, zb.booth_id) FROM drive_scope s LEFT JOIN zone_booths zb ON zb.zone_id = s.zone_id WHERE s.drive_id = $3))${seg}
      GROUP BY ce.user_id`, params);
  return r.rows.map((x) => ({ userId: x.user_id, name: '', visits: x.n }));
}

async function driveProgress(c: pg.PoolClient, m: Membership, areaCol: AreaCols['en'], d: { id: string; kind: string; custom_name: string | null; segment: Segment; starts_on: string; ends_on: string; scope: string; progress_mode?: string }) {
  const visits = (d.progress_mode ?? 'visits') === 'visits';
  const params: unknown[] = [m.partyId, m.acNo, d.id, d.starts_on, d.ends_on];
  const seg = segmentSql(d.segment ?? {}, params);
  // spec dec06-fixes I1: per booth (with zone, block, area) so the admin can narrow from the task's level down to booths.
  const rb = await c.query<{ part_no: number; name: string; zone_id: string | null; zone: string | null; znum: number | null; block: string | null; area: string | null; targeted: number; completed: number }>(
    `WITH scope AS (
       SELECT b.id FROM booths b WHERE b.ac_no = $2 AND (
         NOT EXISTS (SELECT 1 FROM drive_scope s WHERE s.drive_id = $3)
         OR b.id IN (SELECT s.booth_id FROM drive_scope s WHERE s.drive_id = $3 AND s.booth_id IS NOT NULL)
         OR b.id IN (SELECT zb.booth_id FROM drive_scope s JOIN zone_booths zb ON zb.zone_id = s.zone_id WHERE s.drive_id = $3)))
     SELECT b.part_no, b.name, z.id AS zone_id, z.name AS zone, z.number AS znum, nullif(trim(b.block), '') AS block, nullif(trim(b.${areaCol}), '') AS area, count(*)::int AS targeted,
            count(*) FILTER (WHERE ${visits
              // spec task-visits V3: new tasks count this task's own visits; older tasks keep "any contact during the dates"
              ? 'EXISTS (SELECT 1 FROM drive_visits dv WHERE dv.drive_id = $3 AND dv.voter_id = v.id)'
              : 'c.last_contacted_at >= $4::date AND c.last_contacted_at < $5::date + 1'})::int AS completed
       FROM voters v
       LEFT JOIN voter_contacts c ON c.party_id = $1 AND c.ac_no = v.ac_no AND c.voter_id = v.id
       JOIN booths b ON b.id = v.booth_id
       LEFT JOIN zone_booths zb ON zb.party_id = $1 AND zb.booth_id = v.booth_id LEFT JOIN zones z ON z.id = zb.zone_id
      WHERE v.ac_no = $2 AND v.status IN ('active','added') AND v.booth_id IN (SELECT id FROM scope) AND $4::date <= $5::date${seg}
      GROUP BY b.part_no, b.name, z.id, z.name, z.number, b.block, b.${areaCol} ORDER BY b.part_no`, params);
  // by zone, from the booths (zone number order, booths with no zone last)
  const zMap = new Map<string, { zone: string | null; znum: number | null; targeted: number; completed: number }>();
  for (const x of rb.rows) {
    const k = x.zone ?? '';
    const z = zMap.get(k) ?? { zone: x.zone, znum: x.znum, targeted: 0, completed: 0 };
    z.targeted += x.targeted; z.completed += x.completed; zMap.set(k, z);
  }
  const r = { rows: [...zMap.values()].sort((a, b) => (a.znum ?? 1e9) - (b.znum ?? 1e9)) };
  const targeted = r.rows.reduce((a, x) => a + x.targeted, 0);
  const completed = r.rows.reduce((a, x) => a + x.completed, 0);
  const today = istToday(); // spec web-house-task-ist Z1
  const status = today < d.starts_on ? 'not_started' : today > d.ends_on ? 'completed' : 'ongoing';
  const daysLeft = Math.max(0, Math.ceil((Date.parse(d.ends_on) - Date.parse(today)) / 86_400_000));
  return {
    id: d.id, kind: d.kind, name: d.kind === 'other' ? d.custom_name : DRIVE_NAMES[d.kind], segment: d.segment, startsOn: d.starts_on, endsOn: d.ends_on, scope: d.scope,
    status, daysLeft, targeted, completed, pct: targeted ? Math.round((completed / targeted) * 1000) / 10 : 0,
    mode: visits ? 'visits' : 'contacts', byVolunteer: await volunteerCounts(c, m, d, visits),
    byBooth: rb.rows.map((x) => ({ no: x.part_no, name: x.name, zoneId: x.zone_id, zone: x.zone ?? 'Unassigned', block: x.block, area: x.area, targeted: x.targeted, completed: x.completed })),
    byZone: r.rows.map((x) => ({ zone: x.zone ?? 'Unassigned', targeted: x.targeted, completed: x.completed, pct: x.targeted ? Math.round((x.completed / x.targeted) * 1000) / 10 : 0 })),
  };
}

async function namesOf(ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const r = await core.query<{ id: string; name: string }>('SELECT id, name FROM users WHERE id = ANY($1::uuid[])', [ids]);
  return new Map(r.rows.map((x) => [x.id, x.name]));
}
