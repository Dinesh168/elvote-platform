/**
 * Team calendar reminders (spec booth-issues-events-colours O1). Every minute the API picks due reminders with one
 * UPDATE … RETURNING per state DB, so each reminder is sent once even with several API processes, and reminders that
 * are more than 30 minutes late (server was down) are skipped.
 */
import type pg from 'pg';
import { allStateCodes, core, inParty, statePool } from '../db/pools.js';
import { adminsOf, notify } from './notify.js';
import { areaCols } from './places.js';

export type PlaceLevel = 'assembly' | 'zone' | 'booth' | 'village' | 'block' | 'area';
export type Place = { level: PlaceLevel; zoneId?: string | null; booth?: number | null; village?: string | null; block?: string | null; area?: string | null };

const TZ = 'Asia/Kolkata';

/** Part numbers inside a place (null = the whole assembly). */
export async function partsOfPlace(c: pg.PoolClient | pg.Pool, partyId: string, acNo: number, p: Place): Promise<number[] | null> {
  if (p.level === 'assembly') return null;
  if (p.level === 'booth') return p.booth ? [p.booth] : [];
  if (p.level === 'zone') {
    if (!p.zoneId) return [];
    const r = await c.query<{ part_no: number }>(
      `SELECT b.part_no FROM zone_booths zb JOIN booths b ON b.id = zb.booth_id JOIN zones z ON z.id = zb.zone_id
        WHERE zb.zone_id = $1 AND z.party_id = $2 AND z.ac_no = $3`, [p.zoneId, partyId, acNo]);
    return r.rows.map((x) => x.part_no);
  }
  // spec trend-meetings-places B2: block, and area (booths.area or the village — see areaCols)
  if (p.level === 'block') {
    const r = await c.query<{ part_no: number }>('SELECT part_no FROM booths WHERE ac_no = $1 AND lower(block) = lower($2) AND deleted_at IS NULL', [acNo, p.block ?? '']);
    return r.rows.map((x) => x.part_no);
  }
  if (p.level === 'area') {
    const col = (await areaCols(c, acNo)).en;
    const r = await c.query<{ part_no: number }>(`SELECT part_no FROM booths WHERE ac_no = $1 AND lower(${col}) = lower($2) AND deleted_at IS NULL`, [acNo, p.area ?? '']);
    return r.rows.map((x) => x.part_no);
  }
  const r = await c.query<{ part_no: number }>(
    'SELECT part_no FROM booths WHERE ac_no = $1 AND lower(locality) = lower($2) AND deleted_at IS NULL', [acNo, p.village ?? '']);
  return r.rows.map((x) => x.part_no);
}

/** spec phones-meetings-search A5: meeting reminders go to the team's admins only (volunteers see no meetings). */
export const eventRecipients = (partyAcId: string): Promise<string[]> => adminsOf(partyAcId);

export type ReminderCtx = { eventId: string; partyAcId?: string; params: Record<string, string> };
type Send = (userIds: string[], ctx: ReminderCtx) => Promise<void>;
const defaultSend: Send = (ids, ctx) => notify(ids, 'event_reminder', ctx.params, ctx.partyAcId);

type Due = {
  id: string; party_id: string; party_ac_id: string; ac_no: number; kind: string; title: string; starts_at: Date; remind_min: number;
  place_level: PlaceLevel; zone_id: string | null; part_no: number | null; village: string | null; block: string | null; area: string | null; contact_name: string; contact_phone: string;
};

export async function sweepEventReminders(send: Send = defaultSend): Promise<number> {
  let n = 0;
  for (const code of await allStateCodes()) {
    const pool = await statePool(code);
    const due = await inParty(pool, 'ALL', async (c) => (await c.query<Due>(
      `UPDATE team_events SET reminded_at = now()
        WHERE reminded_at IS NULL AND deleted_at IS NULL AND removed_at IS NULL AND remind_at <= now() AND remind_at > now() - interval '30 minutes'
        RETURNING id, party_id, party_ac_id, ac_no, kind, title, starts_at, remind_min, place_level, zone_id, part_no, village, block, area, contact_name, contact_phone`)).rows);
    for (const e of due) {
      const ids = await eventRecipients(e.party_ac_id);
      const time = e.starts_at.toLocaleTimeString('en-IN', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true });
      await send(ids, { eventId: e.id, partyAcId: e.party_ac_id, params: { title: e.title, kind: e.kind, time, remind: String(e.remind_min), contact: e.contact_name } });
      n += 1;
    }
  }
  return n;
}
