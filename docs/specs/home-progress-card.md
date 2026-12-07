# Volunteer Home: no "today's target" card  (REQ HP1) · status: built

Owner 2026-12-07: "remove analytics on dashboard 'XX more to reach today's target' — remove that card"; then "Whole card".

## HP1 Card removed
- The volunteer Home no longer shows the progress card: the today's target ring ("12/25"), "XX more to reach today's target" /
  "Today's target reached", "Last time (year) we won / lost here by N votes", the days-in-a-row chip and the team-rank chip.
- Acceptance: Given a volunteer opens Home, Then none of those appear; everything else on Home is unchanged.
- Replaces spec map-trend G1 (target ring) and T6 (my booth last time) on Home. Nothing else uses the card; the server
  endpoints (`/my-progress`, `/my-booth-result`) stay (unused by the app, harmless).
- App only (website + OTA). No server or data change.
