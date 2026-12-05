# Dashboard, meetings, menus and wording  (REQ D1–D3, M1, T1, S1) · status: built (manual check TC-DM-10 pending)

Owner requests 2026-12-05 (one proposal, owner "confirm", all defaults). Nothing else is removed.

## D1 Voters by group: a bar instead of the circle (admin dashboard)

- The circle's centre number overlapped when it was big. The dashboard's "Voters by group" card now shows the total as a heading ("1,23,456 voters") and one long bar split Ours / Target / Opposition / Not met, followed by the same tappable rows (count + %).
- Only the dashboard / place card changes; Reports and Poll day circles are unchanged.
- New kit component `GroupBar` (`src/design/components/Easy.tsx`).
- Acceptance: with 12,34,567 voters the number is shown in full on one line, nothing overlaps; tapping a row opens the same list as before.

## M1 Schedule meeting: Where = Area or Booth

- "Where" offers **Area** (only when the assembly has 2 or more areas, as today) and **Booth**. Whole assembly, Zone and Block are no longer offered for new meetings.
- Editing an existing meeting set for the whole assembly, a zone, a block or a village keeps that place and shows it as the selected option.
- New meetings default to Area when offered, else Booth.
- Acceptance: new meeting → options Area, Booth (or Booth only); editing a zone meeting → options Zone (current), Area, Booth.

## D2 Booths group on the dashboard

- New tile group **Booths** (dashboard and zone / block / area pages; not on a single booth's page): With volunteer · No volunteer · Strong · Moderate · Weak, counted over the booths in view.
- Strength = the Map's Strong / Moderate / Weak for the team (admin setting, else worked out from past results). `GET /booth-stats` rows gain `strength` ('S' | 'M' | 'W').
- Each tile opens the booth list with that filter on (shown as a pill, removable); the booth list's Filter sheet gains "Volunteers" (with / none) and "Strength" (Strong / Moderate / Weak).
- Acceptance: tile counts equal the booth list's count after tapping; With + No volunteer = all booths in view; Strong + Moderate + Weak = all booths in view.

## T1 "Swing" → "Target" (text only)

- Every voter-group label says Target: "Target", "Target voters", "Target houses", "Target, with mobile", "Marked Target", "Target not voted", etc. Hindi टारगेट, Punjabi ਟਾਰਗੇਟ.
- Election-results meanings stay: "swing booths" (within 100 votes), vote-share "swing"/change.
- Acceptance: no voter-group text in en / hi / pa contains Swing / स्विंग / ਸਵਿੰਗ.

## D3 No "Not living here" on the dashboard

- The "Not living here" tile group is removed from the dashboard and place pages. Reports → Not living here stays.

## S1 Settings and side menu without repeats (admin)

- Side menu keeps the pages. Its Team set-up section keeps Trace and Settings; Zone setup, Team QR and Banner move to Settings only.
- Settings (More) keeps team set-up + account: Zones setup, Branding banner, Team code / QR, Overview (several assemblies only), Switch role, Log out, Delete account. Polling day, Poll, Trend, Win plan and Trace leave Settings (they stay in the side menu).
- Acceptance: no destination appears in both the admin side menu and Settings.

## Data / API changes

- `GET /v1/m/:mid/booth-stats`: each booth gains `strength`. No schema change.

## Non-functional

- No new data collected; counts only. All text in en / hi / pa. Tiles and rows keep roles and spoken labels; the bar has a text label listing the counts.
