/**
 * spec notifications: N1 a person's own stored notices (list, unread count, mark read) and N3 an admin's message to
 * the team (whole team / zones / blocks / areas / booths / chosen volunteers). Message text only, never voter data.
 */
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { core, inParty, statePool } from '../db/pools.js';
import { actorRole, audit, requireFeature, requireMembership, type Membership } from '../lib/access.js';
import { conflict, invalid } from '../lib/errors.js';
import { parse, Uuid } from '../lib/http.js';
import { notify, TEAM_TEMPLATES } from '../lib/notify.js';
import { areaCols } from '../lib/places.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Keep line breaks; drop other control characters. The text is stored and shown as plain text.
const clean = (s: string) => s.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').trim();

const Audience = z.object({
  kind: z.enum(['all', 'zones', 'blocks', 'areas', 'booths', 'people']),
  ids: z.array(z.string().trim().min(1).max(80)).max(1000).default([]),
});
type Audience = z.infer<typeof Audience>;
const Message = z.object({
  audience: Audience,
  template: z.enum(TEAM_TEMPLATES).optional(),
  text: z.string().max(400).transform(clean).pipe(z.string().min(1).max(300)).optional(),
  preview: z.boolean().optional(),
}).refine((b) => !!b.template !== !!b.text, { message: 'choose a ready-made message or write your own', path: ['text'] });

type Person = { user_id: string; name: string };
/** Approved, unpaused volunteers of this team in the audience. */
async function recipients(m: Membership, a: Audience): Promise<Person[]> {
  let parts: number[] | null = null;
  let people: string[] | null = null;
  if (a.kind === 'booths') parts = a.ids.map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 32768);
  else if (a.kind === 'people') people = a.ids.filter((x) => UUID_RE.test(x));
  else if (a.kind !== 'all') {
    const pool = await statePool(m.stateCode);
    parts = await inParty(pool, m.partyId, async (c) => {
      if (a.kind === 'zones') {
        const ids = a.ids.filter((x) => UUID_RE.test(x));
        const r = await c.query<{ part_no: number }>(
          `SELECT b.part_no FROM zones z JOIN zone_booths zb ON zb.zone_id = z.id JOIN booths b ON b.id = zb.booth_id
            WHERE z.party_id = $1 AND z.ac_no = $2 AND z.id = ANY($3::uuid[])`, [m.partyId, m.acNo, ids]);
        return r.rows.map((x) => x.part_no);
      }
      const col = a.kind === 'blocks' ? { en: 'block', local: 'block_local' } : await areaCols(c, m.acNo);
      const r = await c.query<{ part_no: number }>(
        `SELECT part_no FROM booths WHERE ac_no = $1 AND deleted_at IS NULL AND (${col.en} = ANY($2::text[]) OR ${col.local} = ANY($2::text[]))`,
        [m.acNo, a.ids]);
      return r.rows.map((x) => x.part_no);
    });
  }
  if ((parts && !parts.length) || (people && !people.length)) return [];
  const r = await core.query<Person>(
    `SELECT DISTINCT ms.user_id, u.name FROM memberships ms JOIN users u ON u.id = ms.user_id
      WHERE ms.party_constituency_id = $1 AND ms.role = 'volunteer' AND ms.status = 'approved' AND NOT COALESCE(ms.paused, false)
        AND u.deleted_at IS NULL AND u.status = 'active'
        AND ($2::smallint[] IS NULL OR EXISTS (SELECT 1 FROM membership_booths mb WHERE mb.membership_id = ms.id AND mb.part_no = ANY($2::smallint[])))
        AND ($3::uuid[] IS NULL OR ms.id = ANY($3::uuid[]))`,
    [m.partyAcId, parts, people]);
  return r.rows;
}

/** spec message-no-limit D2: the same message to the same people in the last minute (a double tap or a slow network). */
const AGAIN_GAP = `interval '60 seconds'`;
async function justSent(c: pg.PoolClient, partyAcId: string, ids: string[], template: string | null, text: string | null): Promise<boolean> {
  const same = await c.query(
    `SELECT 1 FROM team_messages WHERE party_constituency_id = $1 AND created_at > now() - ${AGAIN_GAP}
        AND template IS NOT DISTINCT FROM $2 AND text IS NOT DISTINCT FROM $3 LIMIT 1`, [partyAcId, template, text]);
  if (!same.rowCount) return false;
  const r = await c.query<{ n: number }>(
    `SELECT count(DISTINCT user_id)::int AS n FROM reminders_sent WHERE party_constituency_id = $1 AND user_id = ANY($2::uuid[])
        AND template = $3 AND sent_at > now() - ${AGAIN_GAP}`, [partyAcId, ids, template ?? 'text']);
  return r.rows[0].n === ids.length;
}

const TODAY = `(date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')`;

export async function notificationRoutes(app: FastifyInstance) {
  app.get('/v1/notifications', async (req) => {
    const q = parse(z.object({ before: z.string().datetime({ offset: true }).optional(), limit: z.coerce.number().int().min(1).max(50).default(30) }), req.query);
    const params: unknown[] = [req.userId, q.limit];
    if (q.before) params.push(q.before);
    const r = await core.query<{ id: string; type: string; title: string; body: string; url: string; created_at: Date; read_at: Date | null }>(
      `SELECT id, type, title, body, url, created_at, read_at FROM notifications
        WHERE user_id = $1${q.before ? ' AND created_at < $3' : ''} ORDER BY created_at DESC, id DESC LIMIT $2`, params);
    const unread = (await core.query<{ n: number }>('SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND read_at IS NULL', [req.userId])).rows[0].n;
    return {
      unread,
      items: r.rows.map((x) => ({ id: x.id, type: x.type, title: x.title, body: x.body, url: x.url, createdAt: x.created_at.toISOString(), read: x.read_at != null })),
    };
  });

  app.get('/v1/notifications/unread', async (req) => {
    const r = await core.query<{ n: number }>('SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND read_at IS NULL', [req.userId]);
    return { unread: r.rows[0].n };
  });

  /** Marks these (or, with no ids, all) of the caller's own notices read. */
  app.post('/v1/notifications/read', async (req) => {
    const b = parse(z.object({ ids: z.array(Uuid).max(200).optional() }), req.body ?? {});
    const r = b.ids
      ? await core.query('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL AND id = ANY($2::uuid[])', [req.userId, b.ids])
      : await core.query('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL', [req.userId]);
    return { marked: r.rowCount ?? 0 };
  });

  /** N3: an admin's message to (part of) the team. `preview` only counts. */
  app.post('/v1/m/:mid/team/message', async (req) => {
    const { mid } = parse(z.object({ mid: Uuid }), req.params);
    const m = await requireMembership(req.userId, mid, 'admin');
    requireFeature(m, 'messages'); // spec feature-switches F2
    const b = parse(Message, req.body);
    const to = await recipients(m, b.audience);
    // spec message-no-limit R1/R2: no daily cap and no 12-hour skip; everyone in the group gets every message.
    if (b.preview) return { count: to.length, sent: 0, skipped: 0 };
    if (!to.length) throw invalid('no_recipients', 'No volunteers in this group.');
    const due: Person[] = to;
    const c = await core.connect();
    try {
      await c.query('BEGIN');
      await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`team_message:${m.partyAcId}`]);
      if (await justSent(c, m.partyAcId, due.map((x) => x.user_id), b.template ?? null, b.text ?? null)) {
        throw conflict('already_sent', 'This message was just sent. Wait a minute to send it again.');
      }
      await c.query(
        'INSERT INTO team_messages (party_constituency_id, sent_by, audience_kind, template, text, recipients) VALUES ($1, $2, $3, $4, $5, $6)',
        [m.partyAcId, req.userId, b.audience.kind, b.template ?? null, b.text ?? null, due.length]);
      await c.query(
        'INSERT INTO reminders_sent (party_constituency_id, user_id, sent_by, template) SELECT $1, u, $2, $3 FROM unnest($4::uuid[]) AS u',
        [m.partyAcId, req.userId, b.template ?? 'text', due.map((x) => x.user_id)]);
      await c.query('COMMIT');
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    } finally {
      c.release();
    }
    const me = (await core.query<{ name: string; mobile: string | null }>('SELECT name, mobile FROM users WHERE id = $1', [req.userId])).rows[0];
    await notify(due.map((x) => x.user_id), 'team_message',
      b.template ? { template: b.template, name: me?.name ?? '', mobile: me?.mobile ?? '' } : { text: b.text! }, m.partyAcId);
    await audit({
      actor: req.userId, role: actorRole(m), action: 'team.message', partyId: m.partyId, stateCode: m.stateCode, acNo: m.acNo,
      details: { count: due.length, kind: b.audience.kind, groups: b.audience.ids.length, template: b.template ?? null },
    });
    // spec message-one-page R4: how many got a phone / browser notification (a registered device) and how many only the in-app notice.
    const phones = (await core.query<{ n: number }>('SELECT count(DISTINCT user_id)::int AS n FROM push_tokens WHERE user_id = ANY($1::uuid[])', [due.map((x) => x.user_id)])).rows[0].n;
    return { count: due.length, sent: due.length, skipped: [] as string[], phones, appOnly: due.length - phones };
  });
}
