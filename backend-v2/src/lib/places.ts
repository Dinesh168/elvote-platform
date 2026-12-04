/**
 * spec trend-meetings-places P1: one "Area" in the app. A booth's area is `booths.area` when the assembly has two or
 * more different areas; otherwise the village from the roll (`booths.locality`). Nothing is written: this only picks
 * which column to read (one small query over the assembly's booths, a few hundred rows).
 */
import type pg from 'pg';

export type AreaCols = { en: 'area' | 'locality'; local: 'area_local' | 'locality_local' };

export async function areaCols(c: pg.Pool | pg.PoolClient, acNo: number): Promise<AreaCols> {
  const r = await c.query<{ n: number }>(
    `SELECT count(DISTINCT lower(trim(area)))::int AS n FROM booths WHERE ac_no = $1 AND deleted_at IS NULL AND nullif(trim(area), '') IS NOT NULL`, [acNo]);
  return r.rows[0].n >= 2 ? { en: 'area', local: 'area_local' } : { en: 'locality', local: 'locality_local' };
}
