/**
 * spec block-ac50-meta M1–M3: make one assembly's booths match the owner's sheet (name, area, block, lat/lng).
 * Usage (dry run first, then --apply):
 *   npx tsx scripts/booth-meta.ts --db demo_elvote_pb --ac 50 --file AC50.xlsx --blocks scripts/data/pb-blocks.json [--apply --backup old.csv]
 * Any problem in the sheet → nothing changes. Apply = one transaction, old values saved to --backup first.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import ExcelJS from 'exceljs';
import pg from 'pg';
import { superUrl } from '../src/config.js';
import { META_FIELDS, planBoothMeta, type DbBooth, type SheetRow } from '../src/lib/boothMeta.js';

const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const db = arg('db');
const ac = Number(arg('ac'));
const file = arg('file');
const blocksFile = arg('blocks');
const apply = process.argv.includes('--apply');
const backup = arg('backup');
if (!db || !ac || !file || !blocksFile || (apply && !backup)) {
  console.error('Usage: tsx scripts/booth-meta.ts --db <state db> --ac <no> --file <xlsx> --blocks <json> [--apply --backup <csv>]');
  process.exit(1);
}

const COLS = { no: 'polling station number', areaLocal: 'area', area: 'area_en', nameLocal: 'polling station name', name: 'polling station name en',
  block: 'block', lat: 'PS latitude', lng: 'PS longitude', ac: 'assembly number' } as const;
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(file);
const ws = wb.worksheets[0];
const head = (ws.getRow(1).values as unknown[]).map((v) => (typeof v === 'string' ? v.trim() : v));
const col = Object.fromEntries(Object.entries(COLS).map(([k, h]) => {
  const i = head.indexOf(h);
  if (i < 1) { console.error(`Column "${h}" not found`); process.exit(1); }
  return [k, i];
})) as Record<keyof typeof COLS, number>;
const rows: SheetRow[] = [];
ws.eachRow((r, n) => {
  if (n === 1) return;
  const v = (k: keyof typeof COLS) => { const x = r.getCell(col[k]).value; return x && typeof x === 'object' && 'result' in x ? (x as { result: unknown }).result : x; };
  rows.push({ ac: v('ac'), no: v('no'), name: v('name'), nameLocal: v('nameLocal'), area: v('area'), areaLocal: v('areaLocal'), block: v('block'), lat: v('lat'), lng: v('lng') });
});

const c = new pg.Client({ connectionString: superUrl(db) });
await c.connect();
try {
  const cur = await c.query<DbBooth>(`SELECT part_no, name, name_local, area, area_local, block, block_local, lat::text, lng::text, location_source
                                        FROM booths WHERE ac_no = $1 AND deleted_at IS NULL`, [ac]);
  const plan = planBoothMeta(ac, rows, cur.rows, JSON.parse(readFileSync(blocksFile, 'utf8')) as Record<string, string>);
  const count = Object.fromEntries(META_FIELDS.map((f) => [f, plan.filter((p) => f in p.set).length]));
  console.log(`${db} AC ${ac}: sheet rows ${rows.length}, booths in DB ${cur.rowCount}, booths to change ${plan.length}`);
  console.log('Fields changing:', JSON.stringify(count));
  for (const p of plan.slice(0, 5)) console.log(`  booth ${p.part_no}:`, JSON.stringify(p.old), '→', JSON.stringify(p.set));
  if (!apply) { console.log('Dry run: nothing written. Add --apply --backup <csv> to write.'); process.exit(0); }

  const q = (s: string | null | undefined) => `"${(s ?? '').replace(/"/g, '""')}"`;
  writeFileSync(backup!, `﻿part_no,${META_FIELDS.join(',')},location_source\n` + cur.rows.map((b) =>
    [b.part_no, q(b.name), q(b.name_local), q(b.area), q(b.area_local), q(b.block), q(b.block_local), b.lat ?? '', b.lng ?? '', b.location_source ?? ''].join(',')).join('\n') + '\n');
  console.log(`Old values saved: ${backup}`);
  await c.query('BEGIN');
  for (const p of plan) {
    const s = p.set;
    const moved = 'lat' in s || 'lng' in s;
    await c.query(
      `UPDATE booths SET name = COALESCE($3, name), name_local = COALESCE($4, name_local), area = COALESCE($5, area), area_local = COALESCE($6, area_local),
              block = COALESCE($7, block), block_local = COALESCE($8, block_local), lat = COALESCE($9::numeric, lat), lng = COALESCE($10::numeric, lng),
              location_source = CASE WHEN $11 THEN 'upload' ELSE location_source END, updated_at = now()
        WHERE ac_no = $1 AND part_no = $2 AND deleted_at IS NULL`,
      [ac, p.part_no, s.name ?? null, s.name_local ?? null, s.area ?? null, s.area_local ?? null, s.block ?? null, s.block_local ?? null, s.lat ?? null, s.lng ?? null, moved]);
  }
  const again = await c.query<DbBooth>(`SELECT part_no, name, name_local, area, area_local, block, block_local, lat::text, lng::text, location_source
                                          FROM booths WHERE ac_no = $1 AND deleted_at IS NULL`, [ac]);
  const left = planBoothMeta(ac, rows, again.rows, JSON.parse(readFileSync(blocksFile, 'utf8')) as Record<string, string>);
  if (left.length) { await c.query('ROLLBACK'); throw new Error(`After update ${left.length} booth(s) still differ; rolled back.`); }
  await c.query('COMMIT');
  console.log(`Applied: ${plan.length} booth(s) changed; re-check shows 0 differences.`);
} finally {
  await c.end();
}
