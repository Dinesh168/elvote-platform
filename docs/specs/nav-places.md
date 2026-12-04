# Trend next to Map; Zones · Blocks · Areas · Booths in the side menu  (REQ P1–P2) · status: confirmed 2026-12-03

- **P1** Admin bottom tabs: Dashboard · Reports · Map · **Trend** · (Poll day) · Team. Trend sits right after Map and also
  shows on polling day (before: hidden on polling day). Hidden only when the Trend feature is off.
- **P2** Side menu "Zones · areas · booths" is replaced by four items: **Zones**, **Blocks**, **Areas**, **Booths**. All open
  the same page (`/admin/booths-all?by=…`) with that kind selected; the page's switch still changes it. Blocks / Areas show
  only when the team's booth data has them.
- Also (same release): "Team calendar" renamed **Meetings & Events** (en/hi/pa); the **+ Schedule** (calendar) and
  **+ Report issue** (admin issues) buttons now show on phones (they were in the top bar that the team bar replaces).

Tests: `src/features/shell/sideMenu.test.tsx` (TC-NP-1/2), `src/features/events/scheduleButton.test.tsx`.
