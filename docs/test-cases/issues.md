# Test cases: booth issues (spec docs/specs/issues.md)

Seed users (OTP 123456): 9000000001 super-admin · 9000000002 Amit, admin JVP AC 66 **and** JVP AC 50 · 9000000003 Suresh,
volunteer JVP AC 66 booths 112, 113 · 9000000004 Rekha, admin LSD AC 66 · 9000000005 Vikram, admin LSD HR AC 12.

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-IS-1 | V1 | Suresh POST issue booth 112, category water, title "Broken hand pump" | 200, status open, booth 112, mine = true, createdBy.role volunteer, no photo field | api |
| TC-IS-2 | V1, O3 | Same POST again with the same id | 200, same issue; only one row in the DB | api |
| TC-IS-3 | V1 | Suresh POST booth 114 (not his) | 403 `booth_forbidden` | api |
| TC-IS-4 | V1 | Title "ab", 121 chars, bad category, details 1,001 chars | 422 each | api |
| TC-IS-5 | V2 | Amit adds issue in booth 114 (AC 66); Suresh lists | Suresh sees 112/113 issues only; 114 not returned | api |
| TC-IS-6 | V2 | Suresh GET `?booth=114` | 403 `booth_forbidden` | api |
| TC-IS-7 | V2 | Suresh edits own open issue title | 200, title changed | api |
| TC-IS-8 | V2 | Suresh PATCH status resolved | 403 `admin_only` | api |
| TC-IS-9 | V2 | Suresh edits an issue Amit created in booth 112 | 403 `not_yours` | api |
| TC-IS-10 | V2 | Amit sets Suresh's issue in_progress; Suresh edits it | 409 `not_open` | api |
| TC-IS-11 | V3 | Suresh's membership set to pending; list / create | 403 | api |
| TC-IS-12 | V3 | Volunteer approved with no booths; list / create | 403 `no_booth` | api |
| TC-IS-13 | A1, O1 | Amit (AC 66 team) lists | sees AC 66 issues incl. Suresh's; none from AC 50 team | api |
| TC-IS-14 | O1 | Amit creates issue in his AC 50 team; Amit lists AC 66 team | AC 50 issue not in AC 66 list (same party, other assembly) | api |
| TC-IS-15 | O1 | Rekha (LSD AC 66) lists | none of JVP's AC 66 issues | api |
| TC-IS-16 | O1 | Rekha PATCH / DELETE a JVP issue id via her own team | 404 `not_found` each | api |
| TC-IS-17 | O1 | Rekha POST with the id of a JVP issue | 409 `id_taken`, JVP issue unchanged | api |
| TC-IS-18 | O1 | Rekha uses Amit's membership id (mid) | 403 | api |
| TC-IS-19 | A2 | Amit POST booth 9999 | 404 `booth_not_found` | api |
| TC-IS-20 | A3 | Amit filters `status=open`, `booth=112`, `category=water` | only matching rows; counts by status for the team | api |
| TC-IS-21 | A3 | Amit resolves, then reopens | resolved_at set, then cleared; audit rows written | api |
| TC-IS-22 | A3 | Amit DELETE; Suresh DELETE | admin 200 and issue gone for all; volunteer 403 `admin_only` | api |
| TC-IS-23 | A1 | 60 issues; GET limit 50 then `before=next` | 50 then 10, newest first, no duplicates | api |
| TC-IS-24 | S1 | Super-admin opens JVP AC 66 team (mid = partyAcId), lists, adds, resolves | same list as Amit; audit role `super_admin` | api |
| TC-IS-25 | B2 | Feature `issues` off for team | 403 `feature_off`; who = admin → volunteer 403, admin ok | api |
| TC-IS-26 | B2 | Photo upload route `PUT issues/:id/photo` | 404 (no image upload, owner 2026-11-29) | api |
| TC-IS-28 | B1 | Migration state/012 on a fresh and on an existing state DB | table + RLS policy exist; rerun is a no-op | api |
| TC-IS-29 | O3 | Issue outbox: enqueue offline, drain ok / duplicate / error | ok and duplicate removed; error moved to problems; nothing lost | unit |
| TC-IS-30 | V1 | Report form validation: title < 3 shows message; Save disabled without category | as stated | unit (RNTL) |
| TC-IS-31 | V2 | Volunteer list shows queued (unsent) issue with "waiting" mark | shown at top | unit (RNTL) |
| TC-IS-32 | O2 | Switch to Hindi / Punjabi | every issues string translated; no key text shown | unit |
| TC-IS-33 | A3 | Admin page on web: tiles, filters, detail sheet, status change | works; screenshot | manual (web) |
| TC-IS-34 | V1 | Android: report offline, go online | issue arrives once | manual (Android) |
| TC-IS-35 | A11y | 130 % font, screen reader labels on tiles / chips / buttons | no clipping; labels read "Open, 3 issues" etc. | manual |
| TC-IS-36 | NFR | 200 issues by one user in a day, then one more | 429 `too_many` | api |
