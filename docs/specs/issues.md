# Booth issues  (REQ V1–V3, A1–A3, S1, O1–O3, B1–B2) · status: built (local) 2026-11-29

## Goal
Owner 2026-11-29: a new feature **Issues**. Volunteers record local problems in their booth (road, water, …);
admins and the super-admin see them for the whole assembly, add their own and track them to resolved.
Nobody ever sees an issue outside their own team, and a volunteer never sees a booth they are not assigned to.

## Users & entry points
| Who | Where |
|---|---|
| Volunteer | Side menu → **Issues** (`/issues`, Home stack). List for the booth chosen in the booth bar, **+ Report issue**. |
| Admin | Side menu → Today → **Issues** (`/admin/issues`). All booths of the team's assembly, filters, detail sheet. |
| Super-admin | Opens a team ("open team as admin", spec usability-r2 S2), then the same admin page. |
| Super-admin | Customer page → feature switch **Issues** (on by default), with the usual "who" setting (all / admin / volunteer). |

A **team** = one party in one assembly (`party_constituencies` row, `partyAcId`). All scoping below is per team.

## Requirements

### V1 Report an issue in my booth
- Behaviour: form with **booth** (only the volunteer's own booths; preselected = current booth), **category** (big icon
  buttons), **title** (required, 3–120 chars), **details** (optional, ≤ 1,000). No photo, no location (owner 2026-11-29, spec location-consent). Save → the issue shows at the top of the list at once, status **Open**,
  reporter = me.
- Acceptance: Given volunteer Suresh (booths 112, 113) When he reports "Broken hand pump" in booth 112 Then it is stored
  with team = his team, booth 112, created_by = Suresh, status open, and appears in his list and in the admin's list.
- Edge cases: title too short → message under the box; offline → see O3; a booth not his → server 403 `booth_forbidden`.

### V2 See issues in my booths
- Behaviour: list of issues of the chosen booth (newest first), with category icon, title, status chip, who reported,
  when. Includes issues reported by other volunteers and by admins for that booth (decision 1).
  Filter chips: All / Open / Resolved.
- Acceptance: Suresh sees issues of booths 112 and 113 only. An issue in booth 114 of the same team is never returned,
  even if he asks for `booth=114` (403 `booth_forbidden`).
- Edit: a volunteer may edit title / details / category of **his own** issue while it is **Open** (decision 3).
  He cannot delete. **Changed 2026-12-03 (spec booth-issues-events-colours A3):** he may set the status (Open / In progress /
  Fixed) of any issue in his own booths.

### V3 No access without an assignment
- Behaviour: a volunteer who is pending, rejected, paused, or approved with **no booths** gets no issue data and cannot
  add one. The side-menu item is hidden when the feature is off for them.
- Acceptance: pending membership → 403 `forbidden`; approved with no booths → list 403 `no_booth`, create 403 `no_booth`.

### A1 Admin sees all issues of the assembly
- Behaviour: list of every issue of the team (all booths), newest first, 50 per page ("Show more").
  Top: three count tiles **Open · In progress · Resolved** (tap = filter).
- Acceptance: admin Amit in team JVP-AC66 sees issues of every AC 66 booth of JVP; **never** JVP-AC50 issues (same
  party, other assembly), LSD-AC66 issues (other party, same assembly) or HR issues.

### A2 Admin adds an issue for any booth
- Behaviour: same form as V1, booth picker lists all booths of the assembly (search by number / name).
- Acceptance: a booth number that is not in the assembly → 404 `booth_not_found`.

### A3 Admin manages issues
- Behaviour: filter by **status**, **booth**, **category**. Tap an issue → detail sheet (all fields, reporter name and role, dates) with status buttons **Open / In progress / Resolved**, Edit, Delete
  (confirm pop-up; soft delete).
- Acceptance: status change is saved with who/when; resolved issues record `resolved_at`; deleted issues disappear for
  everyone; every change is in the audit log.

### S1 Super-admin works inside a team
- Behaviour: identical to admin after opening the team. Audit role = `super_admin`.
- Acceptance: super-admin opening JVP-AC66 sees and changes exactly what Amit sees; the audit row says `super_admin`.

### O1 Strict team isolation
- The server decides scope from the caller's membership (`requireMembership`), never from ids in the body.
- Every query filters `party_ac_id = <team>` **and** runs under the party row-level-security setting (`inParty`).
  RLS alone is not enough: one party can have several assemblies in one state.
- An issue id from another team behaves as "not found" (404), so ids leak nothing.
- Volunteer: `part_no = ANY(<own booths>)` is added to every read and write.

### O2 Languages
- All text in `en.json`, `hi.json`, `pa.json` (`issues.*`). Category names translated; the issue text itself is shown as typed.

### O3 Offline report
- A volunteer's new issue (text fields, booth, category) is saved on the phone first (durable outbox
  `elvote.issues.v1`) and shown at once with a "waiting to send" mark. It is sent by the existing sync engine triggers
  (live / offline / scheduled modes). The phone generates the issue id, so a resend never makes a duplicate.
- A permanent refusal (e.g. booth taken away) moves the item to the existing "problems" list with the server message.

### B1 Table `issues` (each state DB, migration `state/012_issues.sql`)
| column | type | notes |
|---|---|---|
| id | uuid PK | generated by the phone (idempotency) or server `uuid_v7()` |
| party_id | uuid NOT NULL | RLS `party_only` policy |
| party_ac_id | uuid NOT NULL | team (core `party_constituencies.id`) |
| ac_no | smallint NOT NULL | |
| part_no | smallint NOT NULL | booth; FK-checked against `booths (ac_no, part_no)` in code |
| category | text NOT NULL | `road, water, electricity, sanitation, health, welfare, other` |
| title | text NOT NULL | 3–120 |
| details | text | ≤ 1,000 |
| status | text NOT NULL default `open` | `open, in_progress, resolved` |
| created_by | uuid NOT NULL | user id; `created_role` text (`volunteer, admin, super_admin`) |
| client_at, created_at, updated_at, updated_by, resolved_at, deleted_at | | soft delete |
Indexes: `(party_ac_id, created_at DESC) WHERE deleted_at IS NULL`, `(party_ac_id, part_no, created_at DESC) WHERE deleted_at IS NULL`.
No voter is linked to an issue (decision 6). No photo column: owner 2026-11-29 "no need to give option to upload any images".

### B2 API (all under `/v1/m/:mid/`, feature `issues` required, honours "who")
| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `issues?booth&status&category&before&limit` | member | volunteer: own booths only; returns `{ issues, counts, next }` |
| POST | `issues` | member | `{ id, booth, category, title, details?, clientAt? }`; same id again → same issue (200) |
| PATCH | `issues/:id` | admin any field incl. `status`; volunteer own + open, no `status` | |
| DELETE | `issues/:id` | admin | soft delete |
Errors: 403 `booth_forbidden`, 403 `no_booth`, 403 `admin_only`, 403 `not_yours`, 409 `not_open`, 404 `not_found`,
404 `booth_not_found`, 403 `feature_off`, 409 `id_taken` (id used by another team).

## Non-functional requirements (elvote-production)
- **Security:** bound parameters only; scope from membership; RLS + team filter; input lengths enforced by zod; rate: max 200 issues per user per day (429 `too_many`).
- **Privacy / DPDP:** booth-level only, no voter data, no photos; issue text is never logged.
- **Performance:** list ≤ 50 rows per page, indexed by team; counts in one grouped query; < 150 ms p95 for 10k issues per team.
- **Offline:** O3.
- **A11y:** every button has a label (icon + word), 48 px targets, status not by colour only (word on the chip), works at 130 % font.
- **i18n:** O2.
- **Observability:** audit rows `issue.create / issue.update / issue.delete`.

## Known gaps
- No push notification to admins on a new issue (decision 7 — later).

## Out of scope
Photos / image upload (owner 2026-11-29: not wanted), push notifications, issue comments/threads, linking issues to voters, public reporting by citizens, reports/exports.
