/**
 * Assembly outlines (spec docs/specs/assembly-boundary.md). Super-admin uploads a GeoJSON FeatureCollection per state;
 * an admin reads only their own team's assembly outline.
 */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { unitOf } from '../config.js';
import { allStateCodes, statePool } from '../db/pools.js';
import { audit, requireMembership } from '../lib/access.js';
import { ApiError, invalid, notFound } from '../lib/errors.js';
import { parse, Uuid } from '../lib/http.js';

const State = z.string().regex(/^[A-Z]{2}$/);
const MAX = 25 * 1024 * 1024;
type Geometry = { type: 'Polygon' | 'MultiPolygon'; coordinates: unknown };
export interface Outline { acNo: number; name: string | null; geometry: Geometry; points: number }

const bad = (why: string) => invalid('invalid_geojson', why);

/** Checks a FeatureCollection and returns one outline per AC (pure; exported for tests). */
export function parseBoundaries(text: string): Outline[] {
  let d: { type?: string; features?: unknown[] };
  try { d = JSON.parse(text); } catch { throw bad('The file is not valid GeoJSON.'); }
  if (!d || d.type !== 'FeatureCollection' || !Array.isArray(d.features) || !d.features.length) throw bad('The file has no features.');
  const out = new Map<number, Outline>();
  d.features.forEach((f, i) => {
    const ft = f as { properties?: Record<string, unknown>; geometry?: { type?: string; coordinates?: unknown } };
    const ac = Number(ft.properties?.AC_NO ?? ft.properties?.ac_no);
    if (!Number.isInteger(ac) || ac < 1 || ac > 999) throw bad(`Feature ${i + 1}: AC_NO is missing or wrong.`);
    const g = ft.geometry;
    if (!g || (g.type !== 'Polygon' && g.type !== 'MultiPolygon')) throw bad(`AC ${ac}: the shape must be a Polygon or MultiPolygon.`);
    const polys = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) as unknown;
    if (!Array.isArray(polys) || !polys.length) throw bad(`AC ${ac}: the shape has no points.`);
    let points = 0;
    for (const poly of polys) {
      if (!Array.isArray(poly) || !poly.length) throw bad(`AC ${ac}: the shape has no points.`);
      for (const ring of poly) {
        if (!Array.isArray(ring) || ring.length < 4) throw bad(`AC ${ac}: a ring has fewer than 4 points.`);
        for (const p of ring) {
          const [lng, lat] = (Array.isArray(p) ? p : []) as number[];
          if (!(lng >= 68 && lng <= 98 && lat >= 6 && lat <= 38)) throw bad(`AC ${ac}: a point is outside India (use longitude, latitude).`);
          points++;
        }
      }
    }
    const name = typeof ft.properties?.AC_NAME === 'string' ? (ft.properties.AC_NAME as string).slice(0, 120) : null;
    out.set(ac, { acNo: ac, name, geometry: { type: g.type, coordinates: g.coordinates }, points });
  });
  return [...out.values()].sort((a, b) => a.acNo - b.acNo);
}

export async function boundaryRoutes(app: FastifyInstance) {
  // Super-admin (the /v1/admin/ prefix is checked in app.ts).
  app.post('/v1/admin/boundaries', { bodyLimit: MAX + 1024 }, async (req) => {
    const b = parse(z.object({ stateCode: State, geojson: z.string().min(1).max(MAX) }), req.body);
    if (!(await allStateCodes()).includes(b.stateCode)) throw invalid('unknown_state', 'Unknown state.');
    const items = parseBoundaries(b.geojson);
    const pool = await statePool(b.stateCode);
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      for (const x of items) {
        await c.query(
          `INSERT INTO ac_boundaries (ac_no, name, geometry, points, loaded_by, loaded_at) VALUES ($1,$2,$3,$4,$5, now())
           ON CONFLICT (ac_no) DO UPDATE SET name = EXCLUDED.name, geometry = EXCLUDED.geometry, points = EXCLUDED.points, loaded_by = EXCLUDED.loaded_by, loaded_at = now()`,
          [x.acNo, x.name, JSON.stringify(x.geometry), x.points, req.userId]);
      }
      await c.query('COMMIT');
    } catch (e) {
      await c.query('ROLLBACK').catch(() => undefined);
      throw e;
    } finally {
      c.release();
    }
    const acs = items.map((x) => x.acNo);
    await audit({ actor: req.userId, role: 'super_admin', action: 'boundaries.upload', stateCode: b.stateCode, details: { count: acs.length } });
    return { acs };
  });

  app.get('/v1/admin/boundaries', async (req) => {
    const q = parse(z.object({ state: State }), req.query);
    if (!(await allStateCodes()).includes(q.state)) throw invalid('unknown_state', 'Unknown state.');
    const pool = await statePool(q.state);
    const r = await pool.query<{ ac_no: number; name: string | null; points: number; loaded_at: Date }>('SELECT ac_no, name, points, loaded_at FROM ac_boundaries ORDER BY ac_no');
    return { items: r.rows.map((x) => ({ acNo: x.ac_no, name: x.name, points: x.points, loadedAt: x.loaded_at.toISOString() })) };
  });

  // Admin of a team (or the super-admin inside it): only the team's own assembly.
  app.get('/v1/m/:mid/boundary', async (req, reply) => {
    const { mid } = parse(z.object({ mid: Uuid }), req.params);
    const m = await requireMembership(req.userId, mid);
    if (m.role !== 'admin') throw new ApiError(403, 'admin_only', `Only admins see the ${unitOf(m.stateCode) === 'ward' ? 'ward' : 'assembly'} map.`); // spec ward-relation W3
    const pool = await statePool(m.stateCode);
    const r = await pool.query<{ ac_no: number; name: string | null; geometry: Geometry }>('SELECT ac_no, name, geometry FROM ac_boundaries WHERE ac_no = $1', [m.acNo]);
    if (!r.rows[0]) throw notFound('no_boundary');
    reply.header('cache-control', 'private, max-age=86400');
    return { acNo: r.rows[0].ac_no, name: r.rows[0].name, geometry: r.rows[0].geometry };
  });
}
