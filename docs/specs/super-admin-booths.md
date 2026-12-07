# Super-admin: manage a volunteer's booths  (REQ SB1–SB7, O1) · status: built

Owner 2026-12-07: "make it proper like pick from drop down like check box - super admin app is not proper and not much
control - for now give manage booth by super admin and dont touch anything related to admin and volunteer stuff".
Decisions: 1. no limit on booths · 2. warn about unsent changes: yes · 3. one list by booth number with search · 4. all three
places. Website + backend only now; the owner publishes the phone update (OTA) later.

## Goal
The super-admin picks a volunteer's booths from a list with checkboxes (number, name, village) instead of typing numbers,
sees exactly what will be added and removed, who else already has each booth, and whether removing one may refuse work that
is still on the volunteer's phone.

## Users & entry points (super-admin only)
- Team page `/platform/party-ac/[id]` → volunteer → **Booths**.
- Team page → **Add a person** → Volunteer.
- Users page `/platform/users` → person → their volunteer team → booths.

## Requirements
### SB1 Booth drop-down with checkboxes
- A box shows the chosen booths ("31, 32, 33, 97" and the count) with ▾. Tap → it opens **in place** (works inside sheets, no
  pop-up on a pop-up): search box (booth number, name or village), **All / Selected** switch, "Select all shown", one row per
  booth of the team's assembly: ☐/☑, "97 · <booth name>", village / area underneath, tag "also: <names>" (SB5). Done closes it.
- List from the existing super-admin booth list (`GET /v1/admin/booths?state&ac`), sorted by booth number.
- Edge: list still loading → "Loading…"; empty search → "No booth matches"; 300+ booths → list scrolls inside the box.

### SB2 Team page → volunteer → Booths
- The sheet shows the picker with the volunteer's current booths ticked, and underneath a live summary of changes:
  **Add: 97 · Remove: 33** (nothing changed → Save disabled). Save → existing `PUT /v1/admin/customers/:id/members/:mid/booths`.
- At least one booth must stay ticked (to take everything away, use Remove from team).

### SB3 Team page → Add a person (Volunteer)
- The booth text box is replaced by the picker (nothing ticked at first). Add needs at least one booth.

### SB4 Users page
- For each volunteer team of the person, the booth text box is replaced by the picker + the same change summary + "Save booths".
  The reason box (≥ 3 letters) is still required, as today → existing `PATCH /v1/admin/memberships/:id` (audit with reason).

### SB5 Who else has a booth
- Each booth row shows the other **approved volunteers of the same team** who have it ("also: Ramesh, Suraj"), from the
  existing super-admin team list.

### SB6 Unsent-changes warning
- When the change removes at least one booth and the volunteer's phone reported unsent changes at its last sync
  (`memberships.unsent > 0`), show above Save: "<name> has N changes not sent yet (last sync <time>). Removing booth(s) X may
  refuse them." Save still works (label "Remove anyway and save").
- Server: the super-admin team list (`GET /v1/admin/customers/:id/members`) also returns `unsent` and `lastSyncAt`
  (already stored; read-only; super-admin only).

### SB7 No limit
- Super-admin booth saves accept any number of booths of the assembly (owner decision 1). Was: Users page 20, team page /
  add person 50. A sanity cap of 1,000 numbers per request stays (no assembly has that many); every booth must still exist in
  the assembly. The team admin's approve limit (20) is **not** changed (O1).

### O1 Nothing else changes
- No change to admin or volunteer screens, the shared drop-down (`MultiSelect`), the admin approve route or any write rule
  other than SB7's limit. Same audit actions as today.

## Data / API changes
- `GET /v1/admin/customers/:id/members` items + `unsent: number | null`, `lastSyncAt: string | null` (additive).
- `PATCH /v1/admin/memberships/:id` `booths` max 20 → 1,000; `PUT …/members/:mid/booths` and `POST /v1/admin/volunteers`
  `booths` max 50 → 1,000. No table, column or migration.

## Non-functional requirements
- Security: all routes stay behind the super-admin check (`platform.ts` preHandler); booths validated against the assembly.
- Privacy: shows only names of the same team's volunteers to the super-admin, who can already see them.
- Performance: one booth list request per assembly (cached); search runs on the device.
- A11y: each row is a checkbox with its state; "Select all shown" has a mixed state; buttons ≥ 44 px.
- i18n: all new text in en / hi / pa.

## Known gaps
- **Many booths = heavy phone (owner accepted "no limit"):** a volunteer's phone downloads the voters of all their booths,
  so giving one volunteer very many booths makes their app slow and large.
- The admin approve route still accepts non-pending memberships (found 2026-12-07); left for later on owner instruction (O1).

## Out of scope
- Team admins managing booths; phone app (published by the owner later); grouping booths by village.
