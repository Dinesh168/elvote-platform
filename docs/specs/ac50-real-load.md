# AC 50 Rupnagar: replace demo data with the real roll + 2022 results · status: built

## Goal
Owner 2026-12-01: everything on Punjab AC 50 is dummy data (made-up names/EPICs from `real-demo-data`). Load the real roll
(`Elvote-data/datadump/final/PUNJAB_AC50.xlsx`) and the 2022 Form 20 (`PUNJAB_AC50_2022.xlsx`) the same way as AC 03
(`strength-by-share` D1–D3). Booth strength stays automatic (`autoStrength`, share < 20 % Weak, 20–40 % Moderate, > 40 % Strong).
The load must run on the server so it finishes even with the owner's laptop closed.

## Requirements
- R1 Conversion (owner's PC, outside git; counts only): uploader columns as AC 03 — English `name`, `relative_name`, `section`,
  `booth_name`, `booth_address`, `locality` (= area); Punjabi `*_local`; `lat`/`lng` from `geo_location`; relation
  Father/Husband/Mother/Other → F/H/M/**O**; gender Male/Female/Third Gender → M/F/T; EPIC upper-cased.
- R2 Results: the file has no AC/Year columns → AC No. = 50, Year = 2022 added. No electors per booth (turnout % not shown, as AC 03).
  Others (7,187 votes) only in Total Votes.
- R3 Known gaps accepted by the owner: 10 booths without GPS, 1,687 voters without house no., 2 without Punjabi name,
  2 with section 999, 1 house no. > 30 chars (cut to 30).
- R4 Path: same code as the super-admin upload (`stageImport` → `mergeImport`, `parseResultsCsv` → `saveResults`) via
  `backend-v2/scripts/load-ac.ts`. Dummy voters missing from the real roll become `not_in_roll` (hidden, kept for trace).
- R5 Order (server, `nohup`): fresh `pg_dump` of core + pb → rehearsal on restored copies (`rehearse_*`, shard names rewritten,
  loader refuses any other DB via `--expect-db`) → hard checks → live load → same checks → other ACs unchanged → drop copies,
  shred CSVs. Log: `/root/ac50-load/report.txt` (counts only).

## Acceptance
Visible AC 50 voters 169,377 · booths 236 · 2022 results 236 booths, total 135,216 (INC 36,184 · AAP 59,573 · SAD 22,270 · BJP 10,002)
· AC 03 voters unchanged · API health ok.

## R6 Dummy data moved to AC 150 "Demo" (owner 2026-12-02, done 06:21 UTC)
AC 50 must hold only real data. Instead of deleting, the 169,377 dummy voters (made visible again), a copy of the 236
booths, the 2022 results copy, and the demo AAP team (party_constituencies `01a20824…`, admin@gmail.com) with its
39,624 contacts, 39,629 events, 4 poll marks, 6 zones, 5 drives and booth stats moved to Punjab AC 150 "Demo" (Punjab has
117 ACs, so 150 never clashes). Real AC 50 "new" flags cleared. One transaction on the state DB + one core update,
rehearsed on restored copies first. Backups: `/root/backups/demo_elvote_{core,pb}-20261202-0617-before-ac150.dump`.
AC 150 appears in the admin-request assembly list as "150 Demo".

Logins inc50+admin@gmail.com / inc50+vol@gmail.com created in Firebase 2026-12-02 (email still to be verified by the owner).
