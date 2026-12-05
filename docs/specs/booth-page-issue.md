# Report issue from the admin booth page  (REQ I1) · status: replaced 2026-12-03 by spec booth-issues-events-colours A1–A3

> The single Report issue button is replaced by the booth Issues card (`src/features/issues/BoothIssuesCard.tsx`).
> The revert steps below describe the old button.


Owner 2026-12-01: "create issue should be on the booth page for admin — make it last; if asked to revert, it must be easy."

## I1
- Admin place page of one booth (`/admin/place?booth=N`, PlaceView) shows **Report issue** (alert icon + word, below the
  booth's numbers). Tap → `/admin/issues?booth=N&new=1` → the Issues page opens with the form already showing booth N.
- Admin only (volunteer pages unchanged). Feature `issues` off → button hidden.

## How to revert (kept separate on purpose)
1. `src/features/easy/admin/PlaceView.tsx`: delete the block marked `spec booth-page-issue I1`.
2. `src/features/issues/IssuesView.tsx`: delete the lines marked `spec booth-page-issue I1` (reading `booth` / `new` params).
3. Delete `src/features/issues/routeParams.ts` + its test, and string `issues.reportHere` (en/hi/pa). Publish over the air.
