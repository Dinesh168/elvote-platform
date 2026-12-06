# Leader photo  (REQ LP1–LP8) · status: built

Owner 2026-12-06: "i dont want profile photo seperate, both same admin or super admin can chnage and view and this imge need
to show on volunter - not his profile but like thier leader profile kind" · "confirm all - candidate photo and profile photo
for admin is same". Replaces the withdrawn personal photo (docs/specs/profile-photo.md).

## Goal
One photo per team: the candidate (leader) photo. Admins see it as their own picture and can change it; volunteers see it
as their leader, view only.

## Users & entry points
- Admin: header person, Profile (`/admin/profile`), Settings top row (`/admin/more`), side menu head.
- Volunteer: header person (tap → leader card), Profile tab (`/me`) "Your leader" card.
- Super-admin: team page (`/platform/customer/[id]`), unchanged.

## Requirements
### LP1 One photo
- Behaviour: the leader photo is `party_constituencies.candidate_photo_url` (already exists). No new column, no migration.
- Acceptance: Given a photo set from the super-admin team page or by an admin, then the header, Profile, leader card and voter
  slip all show the same picture.

### LP2 (B1) Admin can set and remove it
- `POST /v1/m/:mid/leader-photo` (multipart `file`, PNG/JPG/WebP by content, ≤ 1 MB) → `{ url }`; `DELETE /v1/m/:mid/leader-photo` → `{ ok: true }`.
- Only an approved admin of that team (membership from the sign-in token); volunteers and other teams' admins get 403.
  The super-admin keeps `POST /v1/admin/customers/:id/upload?kind=photo`.
- Every change is audited: `customer.leader_photo_set` / `customer.leader_photo_remove`.
- Edge: not an image → 400 `not_image`; too big → `file_too_big`; offline → "No connection" message, nothing changes.

### LP3 (A1) Admin header
- Every admin of the team sees the team photo next to their own name (was: only when the admin's name equals the candidate's).
  No photo set → initials of the admin's own name. Tap → `/admin/profile` (unchanged).

### LP4 (A2) Admin Profile
- Large circle with the team photo; tap → full screen, ✕ closes. Buttons: "Change photo" (or "Add photo" when none) and
  "Remove photo" (asks first: "Remove the team photo? Everyone in the team stops seeing it."). Gallery only, square crop.
- Own name stays the big name; details unchanged.

### LP5 (A3) Admin Settings row and side menu
- The "you" row at the top of Settings and the side-menu head show the team photo (initials when none).

### LP6 (V1) Volunteer header → leader card
- Tap the header person → a card (view only): large photo (or initials), candidate name, party, assembly, ballot number and
  slogan when set; ✕ / tap outside closes. No change buttons. (Was: opened the volunteer's own Profile.)
- No candidate set → the header tap opens the volunteer's own Profile as before.

### LP7 (V2) Volunteer Profile
- Own name stays the big name with initials (the volunteer's own Profile). Below the details: "Your leader" group with the
  photo, candidate name and party; tap the photo → full screen. No change buttons. Hidden when the team has no candidate name.

### LP8 Super-admin
- Team page upload unchanged; a change there shows for admins and volunteers at their next refresh.

## Data / API changes
- New endpoints in LP2 (docs/API.md). Table `party_constituencies` unchanged. No migration.

## Non-functional requirements
- Security: membership + role from the token; bound SQL parameters; image type checked by content; files served from random names.
- Privacy: the photo is the candidate's public campaign picture; no voter data involved.
- Offline: viewing uses the cached session look; change/remove need a connection and say so.
- Performance: one image ≤ 1 MB, cached by the image loader.
- A11y: photo button "Team photo, tap to view"; buttons ≥ 44 pt; ✕ labelled "Close".
- i18n: all new text in en / hi / pa.

## Out of scope
- Personal photos for volunteers or admins (withdrawn). Camera capture (gallery only).
