/**
 * spec block-ac50-meta M1–M3: plan an update of booth metadata (name, area, block, lat/lng) from the owner's sheet.
 * Pure: the script reads the sheet and the DB, this checks every row and lists the changes. Any problem → no changes.
 */
export interface SheetRow {
  ac: unknown; no: unknown; name: unknown; nameLocal: unknown; area: unknown; areaLocal: unknown; block: unknown; lat: unknown; lng: unknown;
}
export interface DbBooth {
  part_no: number; name: string; name_local: string | null; area: string | null; area_local: string | null;
  block: string | null; block_local: string | null; lat: string | null; lng: string | null; location_source: string | null;
}
export const META_FIELDS = ['name', 'name_local', 'area', 'area_local', 'block', 'block_local', 'lat', 'lng'] as const;
export type MetaField = (typeof META_FIELDS)[number];
export interface BoothChange { part_no: number; set: Partial<Record<MetaField, string>>; old: Partial<Record<MetaField, string | null>> }

const text = (x: unknown) => (typeof x === 'string' ? x.trim().replace(/\s+/g, ' ') : typeof x === 'number' ? String(x) : '');
const loose = (x: string | null | undefined) => (x ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
const coord = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : typeof x === 'string' && x.trim() !== '' && Number.isFinite(Number(x)) ? Number(x) : NaN);

export function planBoothMeta(acNo: number, rows: SheetRow[], db: DbBooth[], blockLocal: Record<string, string>,
  box = { latMin: 29, latMax: 33, lngMin: 73, lngMax: 78 }): BoothChange[] {
  const problems: string[] = [];
  const byNo = new Map(db.map((b) => [b.part_no, b]));
  const seen = new Set<number>();
  const out: BoothChange[] = [];
  rows.forEach((r, i) => {
    const line = `row ${i + 2}`;
    const no = typeof r.no === 'number' ? r.no : Number(text(r.no));
    if (!Number.isInteger(no) || no < 1) { problems.push(`${line}: bad booth number "${text(r.no)}"`); return; }
    if (Number(text(r.ac)) !== acNo) problems.push(`${line} booth ${no}: assembly is "${text(r.ac)}", expected ${acNo}`);
    if (seen.has(no)) problems.push(`${line}: booth ${no} appears twice`);
    seen.add(no);
    const b = byNo.get(no);
    if (!b) { problems.push(`${line}: booth ${no} does not exist in assembly ${acNo}`); return; }
    const want = { name: text(r.name), name_local: text(r.nameLocal), area: text(r.area), area_local: text(r.areaLocal), block: text(r.block) };
    for (const [k, v] of Object.entries(want)) if (!v) problems.push(`${line} booth ${no}: ${k} is blank`);
    const lat = coord(r.lat);
    const lng = coord(r.lng);
    if (!(lat >= box.latMin && lat <= box.latMax) || !(lng >= box.lngMin && lng <= box.lngMax)) problems.push(`${line} booth ${no}: location ${text(r.lat)}, ${text(r.lng)} is outside the state`);
    const bl = blockLocal[want.block];
    if (want.block && !bl) problems.push(`${line} booth ${no}: block "${want.block}" has no Punjabi name`);
    // Matching guard: the booth in the sheet must be the same polling station as in the roll.
    if (b.name_local && want.name_local && b.name_local.trim() !== want.name_local) problems.push(`${line} booth ${no}: Punjabi name "${want.name_local}" ≠ current "${b.name_local}"`);
    if (want.name && loose(b.name) !== loose(want.name)) problems.push(`${line} booth ${no}: name "${want.name}" ≠ current "${b.name}"`);
    const next: Record<MetaField, string> = { ...want, block_local: bl ?? '', lat: lat.toFixed(6), lng: lng.toFixed(6) };
    const cur: Record<MetaField, string | null> = {
      name: b.name, name_local: b.name_local, area: b.area, area_local: b.area_local, block: b.block, block_local: b.block_local,
      lat: b.lat == null ? null : Number(b.lat).toFixed(6), lng: b.lng == null ? null : Number(b.lng).toFixed(6),
    };
    const set: BoothChange['set'] = {};
    const old: BoothChange['old'] = {};
    for (const f of META_FIELDS) if ((cur[f] ?? '') !== next[f]) { set[f] = next[f]; old[f] = cur[f]; }
    if (Object.keys(set).length) out.push({ part_no: no, set, old });
  });
  if (problems.length) throw new Error(`Sheet refused, nothing changed (${problems.length} problem(s)):\n- ${problems.join('\n- ')}`);
  return out;
}
