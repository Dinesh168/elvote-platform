/**
 * spec volunteer-summary B1: what one team member has done — counts only (no voter names, EPIC or voter phones).
 * Every state-DB query is bounded by party + AC + user (index contact_events_user) and runs under the party's RLS.
 */
import type pg from 'pg';
import { core, inParty } from '../db/pools.js';
import type { Membership } from './access.js';
import { notFound } from './errors.js';
import { DRIVE_NAMES, segmentSql, type Segment } from './voters.js';

export const RANGES = ['today', '7d', '30d', 'all'] as const;
export type Range = (typeof RANGES)[number];
/** Days back from IST midnight today (null = all time). */
const BACK: Record<Range, number | null> = { today: 0, '7d': 6, '30d': 29, all: null };
const IST_MS = 5.5 * 3_600_000;

/** IST calendar day of a JS time, as YYYY-MM-DD. */
export const istDay = (ms: number) => new Date(ms + IST_MS).toISOString().slice(0, 10);
/** Start of an IST day (YYYY-MM-DD) as a SQL expression over parameter `p`. */
const istStart = (p: string) => `(${p}::date::timestamp AT TIME ZONE 'Asia/Kolkata')`;

export async function volunteerSummary(pool: pg.Pool, m: Membership, membershipId: string, range: Range) {
  const who = (await core.query<{
    id: string; user_id: string; role: 'admin' | 'volunteer'; name: string; mobile: string | null; requested_at: Date; decided_at: Date | null;
    last_sync_at: Date | null; unsent: number | null; paused: boolean; booths: number[];
  }>(
    `SELECT ms.id, ms.user_id, ms.role, u.name, u.mobile, ms.requested_at, ms.decided_at, ms.last_sync_at, ms.unsent, ms.paused,
            COALESCE(array_agg(mb.part_no ORDER BY mb.part_no) FILTER (WHERE mb.part_no IS NOT NULL), '{}') AS booths
       FROM memberships ms JOIN users u ON u.id = ms.user_id LEFT JOIN membership_booths mb ON mb.membership_id = ms.id
      WHERE ms.id = $1 AND ms.party_constituency_id = $2 AND ms.status = 'approved' AND u.deleted_at IS NULL
      GROUP BY ms.id, u.id`, [membershipId, m.partyAcId])).rows[0];
  if (!who) throw notFound();

  const now = Date.now();
  const today = istDay(now);
  const from = BACK[range] == null ? null : istDay(now - BACK[range]! * 86_400_000);
  const chartFrom = istDay(now - 13 * 86_400_000);
  const userId = who.user_id;

  const state = await inParty(pool, m.partyId, async (c) => {
    // Field work in the range: distinct voters per kind of change (undo entries do not count).
    const w = (await c.query<{ voters: number; houses: number; our: number; target: number; opp: number; phones: number; moved: number; died: number; not_found: number; needs_help: number }>(
      `WITH e AS (
         SELECT voter_id, change FROM contact_events
          WHERE party_id = $1 AND ac_no = $2 AND user_id = $3 AND source <> 'undo' AND ($4::text IS NULL OR at >= ${istStart('$4')}))
       SELECT count(DISTINCT voter_id)::int AS voters,
              (SELECT count(DISTINCT (v.part_no, v.house_no))::int FROM voters v
                WHERE v.ac_no = $2 AND v.house_no IS NOT NULL AND v.house_no <> '' AND v.id IN (SELECT voter_id FROM e)) AS houses,
              count(DISTINCT voter_id) FILTER (WHERE change->>'group' = 'our')::int AS our,
              count(DISTINCT voter_id) FILTER (WHERE change->>'group' = 'target')::int AS target,
              count(DISTINCT voter_id) FILTER (WHERE change->>'group' = 'opp')::int AS opp,
              count(DISTINCT voter_id) FILTER (WHERE change ? 'mobile' AND change->>'mobile' IS NOT NULL)::int AS phones,
              count(DISTINCT voter_id) FILTER (WHERE change->>'residence' = 'moved')::int AS moved,
              count(DISTINCT voter_id) FILTER (WHERE change->>'residence' = 'died')::int AS died,
              count(DISTINCT voter_id) FILTER (WHERE change->>'residence' = 'not_found')::int AS not_found,
              count(DISTINCT voter_id) FILTER (WHERE change->>'needsHelp' = 'true')::int AS needs_help
         FROM e`, [m.partyId, m.acNo, userId, from])).rows[0];
    const last = (await c.query<{ at: Date | null }>(
      `SELECT max(at) AS at FROM contact_events WHERE party_id = $1 AND ac_no = $2 AND user_id = $3 AND source <> 'undo'`, [m.partyId, m.acNo, userId])).rows[0].at;

    // Last 14 IST days, voters met per day.
    const d = await c.query<{ day: string; voters: number }>(
      `SELECT to_char((at AT TIME ZONE 'Asia/Kolkata')::date, 'YYYY-MM-DD') AS day, count(DISTINCT voter_id)::int AS voters
         FROM contact_events WHERE party_id = $1 AND ac_no = $2 AND user_id = $3 AND source <> 'undo' AND at >= ${istStart('$4')}
        GROUP BY 1`, [m.partyId, m.acNo, userId, chartFrom]);
    const byDay = new Map(d.rows.map((x) => [x.day, x.voters]));
    const daily = Array.from({ length: 14 }, (_, i) => {
      const day = istDay(now - (13 - i) * 86_400_000);
      return { day, voters: byDay.get(day) ?? 0 };
    });

    // Booth coverage: voters met in the range / voters in each of the person's booths.
    const cov = who.booths.length ? (await c.query<{ no: number; total: number; met: number }>(
      `SELECT b.part_no AS no, b.voters_count AS total,
              (SELECT count(DISTINCT e.voter_id)::int FROM contact_events e
                WHERE e.party_id = $1 AND e.ac_no = $2 AND e.user_id = $3 AND e.source <> 'undo' AND e.part_no = b.part_no
                  AND ($4::text IS NULL OR e.at >= ${istStart('$4')})) AS met
         FROM booths b WHERE b.ac_no = $2 AND b.part_no = ANY($5::smallint[]) AND b.deleted_at IS NULL ORDER BY b.part_no`,
      [m.partyId, m.acNo, userId, from, who.booths])).rows : [];

    // Tasks: the drives this volunteer sees on their own Tasks list (same rules as GET /tasks).
    const tasks = who.role === 'volunteer' && m.features.tasks ? await volunteerTasks(c, m, userId, who.booths, today) : [];

    const iss = await c.query<{ status: string; n: number }>(
      `SELECT status, count(*)::int AS n FROM issues
        WHERE party_ac_id = $1 AND created_by = $2 AND deleted_at IS NULL AND ($3::text IS NULL OR created_at >= ${istStart('$3')})
        GROUP BY status`, [m.partyAcId, userId, from]);

    const marked = (await c.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM poll_marks pm JOIN elections el ON el.id = pm.election_id
        WHERE pm.party_id = $1 AND pm.ac_no = $2 AND pm.marked_by = $3 AND pm.undone_at IS NULL
          AND el.poll_date = (SELECT max(e2.poll_date) FROM poll_marks p2 JOIN elections e2 ON e2.id = p2.election_id
                               WHERE p2.party_id = $1 AND p2.ac_no = $2 AND p2.marked_by = $3)`, [m.partyId, m.acNo, userId])).rows[0].n;

    return { w, last, daily, cov, tasks, iss: iss.rows, marked };
  });

  // Rank among the team's approved volunteers by voters met in the range (ties share a place; 0s included).
  let rank: { position: number; of: number } | null = null;
  if (who.role === 'volunteer') {
    const vols = (await core.query<{ user_id: string }>(
      `SELECT user_id FROM memberships WHERE party_constituency_id = $1 AND role = 'volunteer' AND status = 'approved'`, [m.partyAcId])).rows.map((x) => x.user_id);
    const counts = await inParty(pool, m.partyId, (c) => c.query<{ user_id: string; n: number }>(
      `SELECT user_id, count(DISTINCT voter_id)::int AS n FROM contact_events
        WHERE party_id = $1 AND ac_no = $2 AND user_id = ANY($3::uuid[]) AND source <> 'undo' AND ($4::text IS NULL OR at >= ${istStart('$4')})
        GROUP BY user_id`, [m.partyId, m.acNo, vols, from]));
    const mine = state.w.voters;
    rank = { position: 1 + counts.rows.filter((x) => x.n > mine).length, of: vols.length };
  }

  // Polling day attendance (core; index presence_events_pc) and the last message from the team.
  const pres = await core.query<{ kind: string; n: number }>(
    `SELECT kind, count(*)::int AS n FROM presence_events
      WHERE party_constituency_id = $1 AND membership_id = $2
        AND poll_date = (SELECT max(poll_date) FROM presence_events WHERE party_constituency_id = $1 AND membership_id = $2)
      GROUP BY kind`, [m.partyAcId, membershipId]);
  const kinds = new Map(pres.rows.map((x) => [x.kind, x.n]));
  const pollDay = state.marked || pres.rows.length
    ? { marked: state.marked, left: kinds.get('left') ?? 0, stillAway: kinds.get('still_away') ?? 0, locationOff: kinds.get('location_off') ?? 0 }
    : null;
  const msg = (await core.query<{ at: Date | null }>(
    'SELECT max(sent_at) AS at FROM reminders_sent WHERE party_constituency_id = $1 AND user_id = $2', [m.partyAcId, userId])).rows[0].at;

  const iss = new Map(state.iss.map((x) => [x.status, x.n]));
  const tTarget = state.tasks.reduce((a, x) => a + x.target, 0);
  const tDone = state.tasks.reduce((a, x) => a + x.done, 0);
  return {
    membershipId: who.id, name: who.name, mobile: who.mobile ?? '', role: who.role, booths: who.booths, paused: who.paused,
    joinedAt: (who.decided_at ?? who.requested_at).toISOString(),
    lastSyncAt: who.last_sync_at ? who.last_sync_at.toISOString() : null, unsent: who.unsent ?? 0,
    lastMessagedAt: msg ? msg.toISOString() : null,
    range,
    work: {
      voters: state.w.voters, houses: state.w.houses, our: state.w.our, target: state.w.target, opp: state.w.opp, phones: state.w.phones,
      moved: state.w.moved, died: state.w.died, notFound: state.w.not_found, needsHelp: state.w.needs_help,
      lastActiveAt: state.last ? state.last.toISOString() : null,
    },
    daily: state.daily,
    boothCoverage: state.cov,
    tasks: { on: !!m.features.tasks && who.role === 'volunteer', items: state.tasks, target: tTarget, done: tDone, pct: pctOf(tDone, tTarget) },
    issues: { open: iss.get('open') ?? 0, inProgress: iss.get('in_progress') ?? 0, resolved: iss.get('resolved') ?? 0 },
    rank,
    pollDay,
  };
}

const pctOf = (done: number, target: number) => (target ? Math.round((done / target) * 100) : 0);

async function volunteerTasks(c: pg.PoolClient, m: Membership, userId: string, booths: number[], today: string) {
  const r = await c.query<{ id: string; kind: string; custom_name: string | null; segment: Segment; starts_on: string; ends_on: string; scope: string; assign: string; parts: number[] | null; assigned: boolean }>(
    `SELECT d.id, d.kind, d.custom_name, d.segment, to_char(d.starts_on, 'YYYY-MM-DD') AS starts_on, to_char(d.ends_on, 'YYYY-MM-DD') AS ends_on, d.scope, d.assign,
            (SELECT array_agg(DISTINCT b.part_no) FROM drive_scope s
               LEFT JOIN zone_booths zb ON zb.zone_id = s.zone_id
               JOIN booths b ON b.id = COALESCE(s.booth_id, zb.booth_id)
              WHERE s.drive_id = d.id) AS parts,
            EXISTS (SELECT 1 FROM drive_assignees a WHERE a.drive_id = d.id AND a.user_id = $3) AS assigned
       FROM drives d
      WHERE d.party_id = $1 AND d.ac_no = $2 AND d.deleted_at IS NULL AND d.ends_on >= $4::date - 30
      ORDER BY d.ends_on`, [m.partyId, m.acNo, userId, today]);
  const out = [];
  for (const d of r.rows) {
    if (d.assign === 'selected' && !d.assigned) continue;
    const scopeParts = d.scope === 'all' ? null : d.parts ?? [];
    const mine = booths.filter((b) => !scopeParts || scopeParts.includes(b));
    if (!mine.length) continue;
    const params: unknown[] = [m.partyId, m.acNo, mine, d.starts_on, d.ends_on, userId];
    const seg = segmentSql(d.segment ?? {}, params);
    const x = (await c.query<{ target: number; done: number }>(
      `SELECT count(*)::int AS target,
              count(*) FILTER (WHERE EXISTS (
                SELECT 1 FROM contact_events e WHERE e.party_id = $1 AND e.ac_no = $2 AND e.user_id = $6 AND e.voter_id = v.id AND e.source <> 'undo'
                   AND e.at >= ${istStart('$4')} AND e.at < (($5::date + 1)::timestamp AT TIME ZONE 'Asia/Kolkata')))::int AS done
         FROM voters v
         LEFT JOIN voter_contacts c ON c.party_id = $1 AND c.ac_no = v.ac_no AND c.voter_id = v.id
        WHERE v.ac_no = $2 AND v.status IN ('active','added') AND v.part_no = ANY($3::smallint[])${seg}`, params)).rows[0];
    const status = today < d.starts_on ? 'not_started' : today > d.ends_on ? 'completed' : 'ongoing';
    const daysLeft = Math.max(0, Math.round((Date.parse(d.ends_on) - Date.parse(today)) / 86_400_000));
    out.push({
      id: d.id, name: d.kind === 'other' ? d.custom_name ?? 'Other' : DRIVE_NAMES[d.kind], startsOn: d.starts_on, endsOn: d.ends_on,
      status, daysLeft, target: x.target, done: x.done, pct: pctOf(x.done, x.target),
    });
  }
  return out;
}
