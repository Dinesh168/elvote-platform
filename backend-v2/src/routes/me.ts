import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { core, statePool } from '../db/pools.js';
import { audit, effectiveFeatures, isSuperAdmin, membershipsOf, type Membership } from '../lib/access.js';
import { assertOneRole } from '../lib/roles.js';
import { requestDeletion, sendDeletionCode } from '../lib/account.js';
import { acLangs } from '../lib/lang.js';
import { pollingDayOf } from '../lib/presence.js';
import { sha256 } from '../lib/auth.js';
import { invalid } from '../lib/errors.js';
import { deleteUpload, saveImage } from '../lib/images.js';
import { parse, PartNo } from '../lib/http.js';
import { adminsOf, notify } from '../lib/notify.js';
import { latestRequestOf, requireProfile } from './access.js';

/** Memberships as the app reads them (also used for the super-admin's "open team as admin", spec usability-r2 S2). */
export async function clientMemberships(ms: Membership[]) {
  const days = await pollingDayOf(ms);
  // spec bilingual-roll L1: the regional language of each membership's assembly
  const langs = new Map<string, Map<number, string>>();
  for (const st of [...new Set(ms.map((m) => m.stateCode))]) langs.set(st, await acLangs(st, ms.filter((m) => m.stateCode === st).map((m) => m.acNo)));
  return ms.map((m, i) => ({
    id: m.id, role: m.role, status: m.status, partyId: m.partyId, partyName: m.partyName, partyAcId: m.partyAcId,
    stateCode: m.stateCode, acNo: m.acNo, acName: m.acName, booths: m.booths, maxZones: m.maxZones, zoneCount: m.zoneCount,
    active: m.active, features: effectiveFeatures(m), look: m.look, sync: m.sync, paused: m.paused, deny: m.deny,
    boothRadiusM: m.boothRadiusM, views: m.views, resultMargin: m.resultMargin, pollingDay: days[i], dataLang: langs.get(m.stateCode)?.get(m.acNo) ?? 'hi',
    ...(m.asSuperAdmin ? { asSuperAdmin: true } : {}),
  }));
}

export async function meRoutes(app: FastifyInstance) {
  app.get('/v1/me', async (req) => {
    const u = await core.query<{ id: string; mobile: string | null; email: string | null; name: string; lang: string; photo_url: string | null }>('SELECT id, mobile, email, name, lang, photo_url FROM users WHERE id = $1', [req.userId]);
    const user = u.rows[0];
    const [sup, ms, accessRequest] = await Promise.all([isSuperAdmin(req.userId), membershipsOf(req.userId), latestRequestOf(req.userId)]);
    return {
      user: { id: user.id, mobile: user.mobile, email: user.email, name: user.name, lang: user.lang, photoUrl: user.photo_url, profileDone: !!user.mobile && !!user.name.trim() },
      isSuperAdmin: sup,
      accessRequest,
      memberships: await clientMemberships(ms),
    };
  });

  app.patch('/v1/me', async (req) => {
    const b = parse(z.object({ name: z.string().trim().min(2).max(80).optional(), lang: z.enum(['en', 'pa', 'hi']).optional() }), req.body);
    await core.query('UPDATE users SET name = COALESCE($2, name), lang = COALESCE($3, lang), updated_at = now() WHERE id = $1', [req.userId, b.name ?? null, b.lang ?? null]);
    return { ok: true };
  });

  /** spec profile-photo B1: the signed-in person's own photo (≤ 2 MB, PNG / JPG / WebP). Nobody can change someone else's. */
  app.post('/v1/me/photo', async (req) => {
    const url = await saveImage(req, 2 * 1024 * 1024);
    const old = await core.query<{ photo_url: string | null }>('SELECT photo_url FROM users WHERE id = $1', [req.userId]);
    await core.query('UPDATE users SET photo_url = $2, updated_at = now() WHERE id = $1', [req.userId, url]);
    deleteUpload(old.rows[0]?.photo_url);
    await audit({ actor: req.userId, role: 'user', action: 'profile.photo_set', entity: 'user', entityId: req.userId });
    return { url };
  });

  app.delete('/v1/me/photo', async (req) => {
    const old = await core.query<{ photo_url: string | null }>('SELECT photo_url FROM users WHERE id = $1', [req.userId]);
    await core.query('UPDATE users SET photo_url = NULL, updated_at = now() WHERE id = $1', [req.userId]);
    deleteUpload(old.rows[0]?.photo_url);
    await audit({ actor: req.userId, role: 'user', action: 'profile.photo_remove', entity: 'user', entityId: req.userId });
    return { ok: true };
  });

  /** Account deletion (spec account-deletion AD1/AD2). */
  /** Phone push token (spec polling-day A1). A token moves to whoever signs in on that phone. */
  app.put('/v1/me/push-token', async (req) => {
    // Web Push subscriptions are JSON (~400–800 chars); phone tokens are short.
    const b = parse(z.object({ token: z.string().trim().min(10).max(2000), platform: z.enum(['android', 'ios', 'web']) }), req.body);
    await core.query(
      `INSERT INTO push_tokens (token, user_id, platform) VALUES ($1,$2,$3)
       ON CONFLICT (token) DO UPDATE SET user_id = $2, platform = $3, updated_at = now()`, [b.token, req.userId, b.platform]);
    return { ok: true };
  });
  app.delete('/v1/me/push-token', async (req) => {
    const q = parse(z.object({ token: z.string().max(2000) }), req.query);
    await core.query('DELETE FROM push_tokens WHERE token = $1 AND user_id = $2', [q.token, req.userId]);
    return { ok: true };
  });

  app.post('/v1/me/delete/code', async (req) => sendDeletionCode(req.userId));

  app.post('/v1/me/delete', async (req) => {
    const b = parse(z.object({
      confirm: z.string().max(20),
      code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code').optional(),
      idToken: z.string().min(20).max(4096).optional(),
    }), req.body);
    return requestDeletion(req.userId, b);
  });

  /** Checks a join code and returns the AC and its booths, so the volunteer can pick booths. */
  app.post('/v1/join/check', async (req) => {
    await requireProfile(req.userId, { nameLater: true }); // the join form may still ask for the name
    await assertOneRole(req.userId, 'volunteer'); // spec usability-r2 R1
    const { code } = parse(z.object({ code: z.string().trim().min(4).max(20) }), req.body);
    const pc = await findCode(code);
    const pool = await statePool(pc.state_code);
    const booths = await pool.query<{ part_no: number; name: string; locality: string }>(
      'SELECT part_no, name, locality FROM booths WHERE ac_no = $1 AND deleted_at IS NULL ORDER BY part_no', [pc.ac_no],
    );
    return { partyName: pc.party_name, stateCode: String(pc.state_code).trim(), acNo: pc.ac_no, acName: pc.ac_name, booths: booths.rows.map((b) => ({ no: b.part_no, name: b.name, village: b.locality })) };
  });

  app.post('/v1/join', async (req) => {
    const b = parse(z.object({
      code: z.string().trim().min(4).max(20),
      name: z.string().trim().min(2).max(80).optional(), // AC4: normally already set in Your details
      epic: z.string().trim().max(20).optional(),
      booths: z.array(PartNo).min(1).max(10),
    }), req.body);
    await requireProfile(req.userId, { nameLater: true });
    await assertOneRole(req.userId, 'volunteer'); // spec usability-r2 R1
    const pc = await findCode(b.code);
    const pool = await statePool(pc.state_code);
    const valid = await pool.query<{ part_no: number }>('SELECT part_no FROM booths WHERE ac_no = $1 AND part_no = ANY($2::smallint[])', [pc.ac_no, b.booths]);
    if (valid.rowCount !== new Set(b.booths).size) throw invalid('booth_invalid', 'Pick booths from the list.');
    await core.query('UPDATE users SET name = COALESCE($2, name), epic = COALESCE($3, epic), updated_at = now() WHERE id = $1', [req.userId, b.name ?? null, b.epic ?? null]);
    await requireProfile(req.userId);
    const m = await core.query<{ id: string; status: string }>(
      `INSERT INTO memberships (user_id, party_constituency_id, role, status) VALUES ($1, $2, 'volunteer', 'pending')
       ON CONFLICT (user_id, party_constituency_id) DO UPDATE
         SET status = CASE WHEN memberships.status IN ('rejected','removed') THEN 'pending' ELSE memberships.status END,
             reject_reason = NULL, requested_at = now(), updated_at = now()
       RETURNING id, status`,
      [req.userId, pc.id],
    );
    if (m.rows[0].status === 'pending') {
      await core.query('DELETE FROM membership_booths WHERE membership_id = $1', [m.rows[0].id]);
      for (const no of new Set(b.booths)) await core.query('INSERT INTO membership_booths (membership_id, part_no, requested) VALUES ($1,$2,true)', [m.rows[0].id, no]);
    }
    await core.query('UPDATE join_codes SET used_count = used_count + 1 WHERE code_hash = $1', [sha256(b.code.toUpperCase())]);
    if (m.rows[0].status === 'pending') {
      // AC11: tell the assembly's admins.
      const who = await core.query<{ name: string }>('SELECT name FROM users WHERE id = $1', [req.userId]);
      await notify(await adminsOf(pc.id), 'volunteer_request', { name: who.rows[0].name, booths: [...new Set(b.booths)].sort((x, y) => x - y).join(', ') }, pc.id);
    }
    return { membershipId: m.rows[0].id, status: m.rows[0].status };
  });
}

async function findCode(code: string) {
  const r = await core.query<{ id: string; state_code: string; ac_no: number; ac_name: string; party_name: string }>(
    `SELECT pc.id, trim(pc.state_code) AS state_code, pc.ac_no, pc.ac_name, p.name AS party_name
       FROM join_codes j JOIN party_constituencies pc ON pc.id = j.party_constituency_id AND pc.deleted_at IS NULL AND pc.status = 'active'
       JOIN parties p ON p.id = pc.party_id
      WHERE j.code_hash = $1 AND j.revoked_at IS NULL AND (j.expires_at IS NULL OR j.expires_at > now())
        AND (j.max_uses IS NULL OR j.used_count < j.max_uses)`,
    [sha256(code.toUpperCase())],
  );
  if (!r.rowCount) throw invalid('code_invalid', 'This code is not valid.');
  return r.rows[0];
}
