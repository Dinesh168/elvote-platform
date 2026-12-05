/**
 * spec surnames-places: surnames of the voters in a chosen place (whole assembly, or several zones / blocks / areas / booths).
 * O1: a real word has 2+ characters and no digits, punctuation or symbols; the surname is the last real word when the
 * name has 2+ real words (capital first letter), otherwise NULL = "No surname". Counts only, never voter names.
 */
import type pg from 'pg';
import { inParty, type statePool } from '../db/pools.js';
import type { Membership } from './access.js';
import { areaCols } from './places.js';

type Pool = Awaited<ReturnType<typeof statePool>>;
export const PLACE_KINDS = ['zone', 'block', 'area', 'booth'] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];

/** O1 in SQL, over alias `v` (voters). */
export const SURNAME_SQL = `(SELECT CASE WHEN count(*) >= 2 THEN initcap((array_agg(w ORDER BY o DESC))[1]) END
   FROM unnest(regexp_split_to_array(trim(v.name), '\\s+')) WITH ORDINALITY AS t(w, o)
  WHERE w ~ '^[^[:digit:][:punct:]]{2,}$')`;

export interface Places { zones: { key: string; name: string }[]; blocks: { key: string; name: string; local: string | null }[]; areas: { key: string; name: string; local: string | null }[]; booths: { key: string; name: string }[] }

/** What the place picker offers: the team's zones (+ "none" for unzoned booths), blocks, areas and booths. */
export async function surnamePlaces(pool: Pool, m: Membership): Promise<Places> {
  const ac = await areaCols(pool, m.acNo);
  const b = (await pool.query<{ part_no: number; name: string; block: string | null; block_local: string | null; area: string | null; area_local: string | null }>(
    `SELECT part_no, name, nullif(trim(block), '') AS block, block_local, nullif(trim(${ac.en}), '') AS area, ${ac.local} AS area_local
       FROM booths WHERE ac_no = $1 AND deleted_at IS NULL ORDER BY part_no`, [m.acNo])).rows;
  const zones = await inParty(pool, m.partyId, (c) => c.query<{ id: string; name: string; booths: number }>(
    `SELECT z.id, z.name, count(zb.booth_id)::int AS booths FROM zones z LEFT JOIN zone_booths zb ON zb.zone_id = z.id AND zb.party_id = z.party_id
      WHERE z.party_id = $1 AND z.ac_no = $2 GROUP BY z.id ORDER BY z.number`, [m.partyId, m.acNo]));
  const zoned = await inParty(pool, m.partyId, (c) => c.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM booths b WHERE b.ac_no = $2 AND b.deleted_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM zone_booths zb JOIN zones z ON z.id = zb.zone_id WHERE zb.booth_id = b.id AND z.party_id = $1 AND z.ac_no = $2)`, [m.partyId, m.acNo]));
  const uniq = (k: 'block' | 'area', l: 'block_local' | 'area_local') => {
    const seen = new Map<string, { key: string; name: string; local: string | null }>();
    for (const x of b) { const v = x[k]; if (v && !seen.has(v.toLowerCase())) seen.set(v.toLowerCase(), { key: v, name: v, local: x[l] }); }
    return [...seen.values()].sort((p, q) => p.name.localeCompare(q.name));
  };
  const withBooths = zones.rows.filter((z) => z.booths > 0);
  return {
    zones: [...withBooths.map((z) => ({ key: z.id, name: z.name })), ...(withBooths.length && zoned.rows[0].n ? [{ key: 'none', name: 'No zone' }] : [])],
    blocks: uniq('block', 'block_local'),
    areas: uniq('area', 'area_local'),
    booths: b.map((x) => ({ key: String(x.part_no), name: `${x.part_no} · ${x.name}` })),
  };
}

/** Booth numbers of the chosen places; null = whole assembly. */
export async function partsOf(pool: Pool, m: Membership, kind: PlaceKind | undefined, keys: string[]): Promise<number[] | null> {
  if (!kind || !keys.length) return null;
  if (kind === 'booth') return [...new Set(keys.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  if (kind === 'block' || kind === 'area') {
    const col = kind === 'block' ? 'block' : (await areaCols(pool, m.acNo)).en;
    const r = await pool.query<{ part_no: number }>(
      `SELECT part_no FROM booths WHERE ac_no = $1 AND deleted_at IS NULL AND lower(trim(${col})) = ANY($2::text[])`,
      [m.acNo, keys.map((k) => k.trim().toLowerCase())]);
    return r.rows.map((x) => x.part_no);
  }
  const ids = keys.filter((k) => /^[0-9a-f-]{36}$/i.test(k));
  const none = keys.includes('none');
  const r = await inParty(pool, m.partyId, (c) => c.query<{ part_no: number }>(
    `SELECT b.part_no FROM booths b WHERE b.ac_no = $2 AND b.deleted_at IS NULL AND (
        b.id IN (SELECT zb.booth_id FROM zone_booths zb JOIN zones z ON z.id = zb.zone_id WHERE z.party_id = $1 AND z.ac_no = $2 AND z.id = ANY($3::uuid[]))
        OR ($4 AND NOT EXISTS (SELECT 1 FROM zone_booths zb JOIN zones z ON z.id = zb.zone_id WHERE zb.booth_id = b.id AND z.party_id = $1 AND z.ac_no = $2)))`,
    [m.partyId, m.acNo, ids, none]));
  return r.rows.map((x) => x.part_no);
}

const COUNTS = `count(*)::int AS total,
  count(*) FILTER (WHERE c.first_contacted_at IS NOT NULL OR c.group_code IS NOT NULL)::int AS met,
  count(*) FILTER (WHERE c.group_code = 'our')::int AS our,
  count(*) FILTER (WHERE c.group_code = 'target')::int AS target,
  count(*) FILTER (WHERE c.group_code = 'opp')::int AS opp`;

/** Surnames with counts (top 3,000) + the No surname row + total voters in the place. */
export async function surnameList(c: pg.PoolClient, m: Membership, parts: number[] | null) {
  const r = await c.query<{ surname: string | null; total: number; met: number; our: number; target: number; opp: number }>(
    `WITH v AS (SELECT v.id, v.ac_no, ${SURNAME_SQL} AS surname FROM voters v
                 WHERE v.ac_no = $2 AND v.status IN ('active','added') AND ($3::smallint[] IS NULL OR v.part_no = ANY($3::smallint[]))),
          g AS (SELECT v.surname, ${COUNTS} FROM v LEFT JOIN voter_contacts c ON c.party_id = $1 AND c.ac_no = v.ac_no AND c.voter_id = v.id GROUP BY v.surname)
     (SELECT * FROM g WHERE surname IS NOT NULL ORDER BY total DESC, surname LIMIT 3000)
     UNION ALL (SELECT * FROM g WHERE surname IS NULL)`, [m.partyId, m.acNo, parts]);
  const voters = (await c.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM voters v WHERE v.ac_no = $1 AND v.status IN ('active','added') AND ($2::smallint[] IS NULL OR v.part_no = ANY($2::smallint[]))`,
    [m.acNo, parts])).rows[0].n;
  const none = r.rows.find((x) => x.surname === null);
  return {
    voters,
    surnames: r.rows.filter((x) => x.surname !== null).map((x) => ({ surname: x.surname as string, total: x.total, met: x.met, our: x.our, target: x.target, opp: x.opp })),
    noSurname: none ? { total: none.total, met: none.met, our: none.our, target: none.target, opp: none.opp } : null,
  };
}

/** One surname (null = No surname) booth by booth inside the place. */
export async function surnameBooths(c: pg.PoolClient, m: Membership, parts: number[] | null, surname: string | null) {
  const r = await c.query<{ no: number; name: string; total: number; met: number; our: number }>(
    `WITH v AS (SELECT v.id, v.ac_no, v.part_no, ${SURNAME_SQL} AS surname FROM voters v
                 WHERE v.ac_no = $2 AND v.status IN ('active','added') AND ($3::smallint[] IS NULL OR v.part_no = ANY($3::smallint[])))
     SELECT v.part_no AS no, b.name, count(*)::int AS total,
            count(*) FILTER (WHERE c.first_contacted_at IS NOT NULL OR c.group_code IS NOT NULL)::int AS met,
            count(*) FILTER (WHERE c.group_code = 'our')::int AS our
       FROM v LEFT JOIN voter_contacts c ON c.party_id = $1 AND c.ac_no = v.ac_no AND c.voter_id = v.id
       JOIN booths b ON b.ac_no = v.ac_no AND b.part_no = v.part_no AND b.deleted_at IS NULL
      WHERE v.surname IS NOT DISTINCT FROM $4
      GROUP BY v.part_no, b.name ORDER BY total DESC, v.part_no`, [m.partyId, m.acNo, parts, surname]);
  return { surname, total: r.rows.reduce((a, x) => a + x.total, 0), booths: r.rows };
}
