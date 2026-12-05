# One "Message volunteers" page  (REQ M1–M6) · status: built

Owner 2026-12-04: "what's different message to team and quiet volunteers - both should be same page but based on where it comes it needs to
pre check the check boxes of those booths". Confirmed with defaults ("confirm"). Replaces the "user friendly Send message" plan (U1–U5 folded in).
Builds on docs/specs/notifications.md (N3) and map-trend Q1 (quiet volunteers).

## M1 Same page from everywhere
- Team tab → "Send message"; Dashboard → "Quiet volunteers"; place page (booth / zone / block / area) → "Message volunteers"; root place page → "Quiet volunteers".
- The old Quiet volunteers screen (/admin/remind) now shows this page.

## M2 Tick list, grouped by booth
- Volunteers (approved, not paused) under their first booth; a booth heading checkbox ticks / unticks all listed under it.
- Each name: booths, "Quiet N days" / "Never worked" tag when quiet (3+ days).
- Top: search (name / booth number), "Select all" / "Clear" (acts on what is shown), chips All · Quiet only, and Zone / Block / Area to show one place.

## M3 Pre-ticked by where it was opened
- from=quiet: the quiet ones (of that place when a place is given); from=place: that place's volunteers; from=team: whole team.

## M4 One message list
- Booth needs you today · Few days left · Call me if you need help (adds the admin's name and mobile) · Team meeting today · Send your saved work · Thank you · ✏️ Write my own (≤ 300).
- Ready-made ones in each volunteer's language; own text as written.

## M5 Easy finish
- Preview card (what the volunteer sees). Fixed bottom button "Send to N volunteers"; when disabled, a line says why.
- Confirm → ✓ screen "Sent to N volunteers" (+ who was skipped) with "Done" and "Send another". "N messages left today" only when ≤ 3 left.

## M6 Delivery and limits
- Push + stored notice (notifications N1). Audited `team.message`.
- 10 sends per team per India day (429 message_limit); a volunteer gets at most one message (alert or team message) per 12 hours — they are skipped and listed;
  if everyone ticked was messaged in 12 h → 429 remind_limit.
- API: `POST /v1/m/:mid/team/message` adds templates `booth_needs_you`, `days_left`, `call_me`; returns `{ count, sent, skipped: string[], left }`; preview returns `skipped` (number).
  Old `/remind` kept for older app versions. No database change.

## Non-functional
- Checkboxes have roles and spoken state; 48 px rows; en/hi/pa; 1,000 volunteers render as one list (no per-row queries).

## Revision 2026-12-04 (owner: "check box in dropdown to select multiple … block, whole assembly, zones, booths / volunteer", "or quiet only" → "confirm")
Replaces M2/M3 (tick list grouped by booth, filter chips):
- W1 "Send to" drop-down: Whole assembly · Blocks · Zones · Booths · Volunteers (Blocks / Zones only when the assembly has them).
- W2 a second drop-down with checkboxes to choose several (search, Select all of what is shown, "Done · N chosen"); options show booths and volunteers;
  chosen ones also show as removable tags. Changing "Send to" clears the choice. Volunteers list shows booth and "Quiet N days".
- W3 only the current "Send to" counts. "Goes to N volunteers" always visible.
- W4 opened from: Team → Whole assembly; Quiet volunteers → Whole assembly + quiet only; booth / block / zone page → that type with that place chosen;
  area page → Volunteers with that area's volunteers chosen.
- W5 "Only quiet volunteers (no work for 3+ days)" checkbox narrows any choice.
- New design component `src/design/components/MultiSelect.tsx`. App only; the server receives the resolved volunteer list (`kind: 'people'`).
