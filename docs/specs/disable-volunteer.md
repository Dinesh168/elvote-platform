# Admin disables a volunteer  (REQ D1–D3) · status: built (local) 2026-11-29

## Goal
Owner 2026-11-29: an admin (and the super-admin) can disable a volunteer so they cannot use the app for that team.

## Requirements
### D1 Admin disables / enables a volunteer of their own team
- Behaviour: Team page → volunteer → **Disable** (confirm pop-up) / **Enable**. Uses the existing per-team pause
  (`memberships.paused`, spec easy-redesign B4): every team request answers 403 `paused`, the app shows the paused page,
  no voter data is served. Takes effect on the next request (no cache).
- Only volunteers (decision 6): disabling an admin → 403 `volunteers_only`. Only own team: another team's membership → 404.
- Re-enable (decision 5): an admin cannot enable someone the super-admin disabled → 403 `paused_by_provider`.
- Offline changes (decision 7): changes the phone sends after the disable are refused; the phone moves them to "problems"
  (kept on the device, not saved). Issues in the issue queue likewise.
- Limit (decision 8): a disabled volunteer still counts toward the team's volunteer limit.
- Acceptance: admin disables Suresh → Suresh's `/v1/m/:mid/voters`, `/issues`, `/changes/batch` answer 403 `paused`;
  admin enables → works again.
### D2 Super-admin
- The existing `PATCH /v1/admin/memberships/:id/access { paused }` records `paused_by = super_admin`; the new team route
  used by a super-admin inside a team also records `super_admin`. The super-admin can enable anyone.
### D3 Audit
- `member.pause` / `member.unpause` with actor role.

## Data / API
- core migration 013: `memberships.paused_by text CHECK (paused_by IN ('admin','super_admin'))`, NULL when not paused.
- `PATCH /v1/m/:mid/team/:membershipId/access { paused: boolean }` (admin) → `{ paused, pausedBy }`.
- `GET /v1/m/:mid/team` items gain `paused`, `pausedBy`.
- Paused message: "Your access to this team is paused. Contact your admin."

## Non-functional
Scope from the caller's membership only; bound SQL; audit; strings in en/hi/pa; Disable is a destructive-looking action → confirm dialog, red.
