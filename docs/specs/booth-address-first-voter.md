# Booths named by address · First time voter 18–22  (REQ B1, F1) · status: built; B1 reverted 2026-12-01

Owner 2026-11-27: many booths share one polling station name (e.g. "KHANPUR" ×4), so a booth is shown by its
polling station **address**; and "First vote 18–20" becomes **"First time voter" 18–22**. Ship over the air.

## B1 Booth = number + polling station address — REVERTED 2026-12-01
**Owner 2026-12-01: revert to before.** Booths are named "12 · polling station name" again everywhere (`useBoothText` returns
the name); booth search matches number or name only (decision 1: no address search). F1 stays.

Original 2026-11-27 text, kept for history:
- Text = the booth's address in the person's language (Punjabi / Hindi address when the app is in the assembly's data
  language, else English), else the polling station name. Shown as "12 · GOVT. ELEMENTARY SCHOOL, KHANPUR".
- Where: volunteer Choose booth, Home stats, Poll day, Me; admin dashboard scope picker, booth lists, zone / area
  pages, Places, map list + pin card + search, Surnames booth dropdown, Zones editor, Team booth chips (screen reader),
  Reports (matrix, compare, daily, not living here), admin Poll day, polling-day page.
- One source: `useBoothText()` in `src/features/data.ts` (booth directory `/v1/m/:mid/booths`, which already returns
  `address` / `addressLocal`). Super-admin pages (no team) keep the name.
- Not changed: lists of several booth numbers ("Booth 12, 13"), map pins (number only).

## F1 First time voter, 18–22
- Age band a1 = 18–22 (was 18–20) in the server counters (`stats.ts`), the client filters / counts / voter card tag.
  Label "First time voter(s)" in en / hi / pa. Other bands unchanged (young 18–34 overlaps as before).
- Migration state/011 queues every existing counter row for recompute, so all teams' dashboards update after deploy.

## Non-functional
No new data, no PII change. a11y labels use the same text. Over-the-air update + web + backend deploy.
