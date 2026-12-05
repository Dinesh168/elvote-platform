# Surnames by place  (REQ O1, A1–A3, B1) · status: built (manual checks TC-SP-9..10 pending)

Owner request 2026-12-05: surnames should be pickable for the whole assembly or several zones / booths / areas / blocks (checkboxes), show surname + count, and tapping a surname shows its count in each booth of that place. Surname rule from the owner: a name needs at least two words; one word or junk is counted under "No surname". Owner confirmed all defaults the same day. Nothing is removed.

## Goal

Admins see which families (surnames) live where, for any mix of places, and drill into one surname booth by booth.

## Users & entry points

- Admin → Dashboard → Surnames (existing screen).
- Volunteer → Home → Surnames gets the same surname rule only (decision 4); its screen is otherwise unchanged.

## Requirements

### O1 Surname rule

- A **real word** = 2 or more characters with no digits, punctuation or symbols (any script).
- The surname is the **last real word**, when the name has **2 or more real words**. Otherwise the voter counts under **No surname**.
- Capitals are merged: the surname is shown with a capital first letter ("SANDHU", "sandhu" → "Sandhu") (decision 2).
- English name field (`voters.name`) (decision 3). Singh / Kaur / Kumar / Devi count as normal surnames (decision 1).
- Acceptance: "Gurpreet Singh Sandhu" → Sandhu; "Dinesh" → No surname; "Ramesh K." → No surname; "123 ##" → No surname; "RAMESH KUMAR" and "ramesh kumar" → Kumar (one row).
- Same rule on the server (SQL) and in the volunteer app (TypeScript, `surnameOf`).

### A1 Choose the place

- "Show": Whole assembly (default) · Zone · Block · Area · Booth (only kinds this assembly has; Area needs 2 or more areas — same as Trend).
- For Zone / Block / Area / Booth: a checkbox list (the app's `MultiSelect`) to tick several of that kind. Nothing ticked = whole assembly.
- Acceptance: ticking booths 12 and 15 shows surnames counted over those two booths only; changing the kind clears the ticks.

### A2 List

- Unchanged columns: surname, voter count, % met, % Ours (bar + line); search; sort Most voters / A–Z.
- **No surname** is one row, always last (also with A–Z and search), shown only when its count > 0.
- Rows are tappable (role button, label includes the counts).

### A3 Surname by booth

- Tapping a row opens a sheet: title = surname (or "No surname"), total at the top, then every booth in the chosen place that has that surname: "Booth 12 · <name>", count, met, Ours; sorted by count (most first).
- Counts only (decision 5). Done closes it.
- Acceptance: the booth counts add up to the row's count.

### B1 Server

- `GET /v1/m/:mid/surnames?kind=zone|block|area|booth&keys=…&keys=…` (repeatable `keys`; no kind = whole assembly). Old `zone=` / `booth=` still work.
  → `{ voters, surnames: [...as before], noSurname: { total, met, our, target, opp } | null, places: { zones, blocks, areas, booths: [{ key, name, local? }] } }`.
- `GET /v1/m/:mid/surnames/booths?surname=<s>|none=1&kind=…&keys=…` → `{ surname: string | null, total, booths: [{ no, name, total, met, our }] }`.
- Admin of the team only; zone ids are the team's own; block / area match ignores case and spaces; bound parameters only; counts only.

## Data / API changes

- No schema change. Two endpoints (one changed, one new). Client: admin Surnames screen, `features/voters/surnames.ts` (rule), i18n `asur.*`.

## Non-functional requirements

- **Security:** admin-only, team-scoped, RLS for contacts; keys validated (max 500, each ≤ 120 chars).
- **Privacy:** aggregates only, no voter names returned.
- **Performance:** one scan of the chosen booths per request (same cost as today's whole-assembly scan); the list stays capped at 3,000 surnames. Caching per assembly is a known follow-up (BUG-58).
- **Offline:** admin screen is online-only (as today) with the standard offline / Retry state; the volunteer page works offline (local data).
- **a11y / i18n:** rows and booth lines have spoken labels; all text in en / hi / pa.

## Out of scope

- Opening the voter list from the per-booth sheet (decision 5).
- Regional-name surnames.
