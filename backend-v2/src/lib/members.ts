/**
 * Volunteer approval, shared by the admin Team page and the super-admin (spec accounts-access AC10).
 */
import { core } from '../db/pools.js';
import { audit, checkLimit } from './access.js';
import { checkBoothsExist, setBooths } from './boothAssign.js';
import { conflict, notFound } from './errors.js';
import { areaOf, notify } from './notify.js';
import { assertOneRole } from './roles.js';

interface Customer { partyAcId: string; partyId: string; stateCode: string; acNo: number }
type Actor = { userId: string; role: 'admin' | 'super_admin' };

export async function customerById(partyAcId: string): Promise<Customer> {
  const r = await core.query<{ party_id: string; state_code: string; ac_no: number }>(
    'SELECT party_id, trim(state_code) AS state_code, ac_no FROM party_constituencies WHERE id = $1 AND deleted_at IS NULL', [partyAcId]);
  if (!r.rowCount) throw notFound();
  return { partyAcId, partyId: r.rows[0].party_id, stateCode: r.rows[0].state_code, acNo: r.rows[0].ac_no };
}

export async function approveVolunteer(c: Customer, membershipId: string, booths: number[], by: Actor) {
  await checkBoothsExist(c.stateCode, c.acNo, booths); // spec admin-booths AB14: only booths that exist (not deleted)
  await checkLimit(c.partyAcId, 'volunteer', membershipId);
  const who = await core.query<{ user_id: string }>('SELECT user_id FROM memberships WHERE id = $1 AND party_constituency_id = $2', [membershipId, c.partyAcId]);
  if (who.rows[0]) await assertOneRole(who.rows[0].user_id, 'volunteer'); // spec usability-r2 R1
  const r = await core.query<{ user_id: string }>(
    `UPDATE memberships SET status = 'approved', decided_by = $3, decided_at = now(), reject_reason = NULL, updated_at = now()
      WHERE id = $1 AND party_constituency_id = $2 AND role = 'volunteer' AND status = 'pending' RETURNING user_id`, [membershipId, c.partyAcId, by.userId]);
  // spec admin-booths AB13: only a pending request can be approved (was: any member, which replaced their booths).
  if (!r.rowCount) {
    const x = await core.query(`SELECT 1 FROM memberships WHERE id = $1 AND party_constituency_id = $2 AND role = 'volunteer'`, [membershipId, c.partyAcId]);
    if (x.rowCount) throw conflict('not_pending', 'This request was already decided. Refresh the list.');
    throw notFound();
  }
  await setBooths(membershipId, booths, by.userId); // AB11: booth history opened
  await audit({ actor: by.userId, role: by.role, action: 'member.approve', partyId: c.partyId, stateCode: c.stateCode, acNo: c.acNo, entity: 'membership', entityId: membershipId, details: { booths: [...new Set(booths)] } });
  await notify([r.rows[0].user_id], 'approved', await areaOf(c.partyAcId));
}

export async function rejectVolunteer(c: Customer, membershipId: string, reason: string, by: Actor) {
  const r = await core.query<{ user_id: string }>(
    `UPDATE memberships SET status = 'rejected', reject_reason = $3, decided_by = $4, decided_at = now(), updated_at = now()
      WHERE id = $1 AND party_constituency_id = $2 AND role = 'volunteer' RETURNING user_id`, [membershipId, c.partyAcId, reason, by.userId]);
  if (!r.rowCount) throw notFound();
  await audit({ actor: by.userId, role: by.role, action: 'member.reject', partyId: c.partyId, stateCode: c.stateCode, acNo: c.acNo, entity: 'membership', entityId: membershipId });
  await notify([r.rows[0].user_id], 'rejected', { reason });
}
