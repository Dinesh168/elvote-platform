# Surnames by booth, copy EPIC, marked voter stays  (REQ A1, O1, V1, V2) · status: built

## Goal
Small usability fixes from the owner (2026-11-26): admin surnames for one booth, one surname rule everywhere, copy a
voter's EPIC, and a voter marked inside a filtered list must not vanish before the volunteer finishes the card.

## Users & entry points
- Admin → Dashboard → Surnames.
- Volunteer (and admin booth pages) → Voters list → voter card.

## Requirements
### A1 Admin surnames by assembly / zone / booth
- Behaviour (owner 2026-11-26, replaces the zone chips): above "Most voters | A–Z", a **Show** dropdown — Whole
  assembly (default), Zone, Booth (Zone only when zones exist). Picking Zone or Booth shows a second dropdown beside it
  to pick which one (first one pre-picked; booth list searchable). The API call passes `zone` or `booth` (already
  supported by `GET /v1/m/:mid/surnames`).
- Acceptance: Given an assembly, When the admin picks Show = Booth and booth 12, Then only booth 12's surnames and
  counts show; Show = Whole assembly shows all.
- Edge cases: no zones (Show has Assembly / Booth), 400+ booths (searchable sheet), language switch.

### O1 Surname rule
- Behaviour: surname = **last word** of the voter name (two words → second word; "Ram Kumar Patil" → Patil; one word →
  that word). Same rule on the server SQL (`regexp_replace(trim(name), '^.*\s', '')`) and in `features/voters/surnames.ts`.
  No change in code, only tests that pin it.

### V1 Copy EPIC
- Behaviour (changed by owner 2026-11-29, fixed same day after owner test): **long-press or double-tap** the EPIC line copies
  it and never opens or closes the card. A single tap on the EPIC opens / closes the card after a short wait (300 ms, to tell it
  from a double tap). Taps elsewhere on the card open / close it at once, as before. Screen readers: hint "Press and hold,
  or tap twice quickly, to copy". Web: copies to the clipboard and shows
  "EPIC copied". Android / iOS: opens the phone's share sheet with the EPIC number (the sheet has "Copy"). The
  installed builds have no clipboard module and the owner chose no new build; an over-the-air update is enough.
- Acceptance: Given a voter card, When the volunteer single-taps the EPIC, Then nothing is copied and the card opens /
  closes; When they long-press or double-tap it (within 300 ms), Then the share sheet (phone) or "Copied" (web) appears,
  and the card is not opened or closed at all.

### V2 Marked voter stays in a filtered list
- Behaviour: in the Voters list, the voter just marked (group, needs help, phone, lives here) stays on screen with the
  card open, even if they no longer match the filter or search, until the card is closed, another voter is opened,
  or the filter / search changes. A line on the card says "Will leave this list when you close it".
- Acceptance: Given the Target list, When the volunteer marks a voter Our, Then the card stays open and they can add a
  phone and change "Lives here"; When they close the card, Then the voter leaves the list.

## Data / API changes
None (no DB change, no new endpoint). Client only + tests. Ships as an EAS over-the-air update and web deploy.

## Non-functional requirements
- Privacy: EPIC is shared only by the user's own action; nothing is logged.
- a11y: EPIC line is a button labelled "Copy EPIC <number>"; hint line is read by screen readers.
- i18n: new strings in en / hi / pa.
- Performance: the stay rule is one id comparison per row.

## Out of scope
A true one-tap clipboard on phones (needs `expo-clipboard` and a new build); restricting admins to allocated zones.
