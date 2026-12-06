/**
 * Who is the big name in the header and on the Settings / Me card (spec candidate-first A1, A2, V1, O3).
 * - Admin: their own name. Own profile photo (spec profile-photo P3), else the candidate photo when the admin IS the
 *   candidate (same name), else initials.
 * - Volunteer: the team's candidate; no candidate → app name, else party name.
 * `party` is the small second line, null when it would repeat the title.
 */
export interface IdentityTeam {
  partyName: string;
  look?: { appName?: string | null; logoUrl?: string | null; candidateName?: string | null; candidatePhotoUrl?: string | null } | null;
}

export interface Identity { title: string; party: string | null; photo: string | null; initials: string }

const norm = (s: string | null | undefined) => (s ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
export const sameName = (a: string | null | undefined, b: string | null | undefined) => !!norm(a) && norm(a) === norm(b);
export const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export function identity(role: 'admin' | 'volunteer' | string, m: IdentityTeam, userName?: string | null, userPhoto?: string | null): Identity {
  const look = m.look ?? {};
  const party = m.partyName || '';
  const candidate = (look.candidateName ?? '').trim();
  const own = (userName ?? '').trim();
  let title: string;
  let photo: string | null = null;
  if (role === 'admin' && own) {
    title = own;
    photo = userPhoto || (sameName(own, candidate) ? look.candidatePhotoUrl ?? null : null);
  } else if (role !== 'admin' && candidate) {
    title = candidate;
    photo = look.candidatePhotoUrl ?? null;
  } else {
    title = (role !== 'admin' && look.appName?.trim()) || party || 'ElVote';
  }
  return { title, party: party && norm(party) !== norm(title) ? party : null, photo, initials: initialsOf(title) || '?' };
}
