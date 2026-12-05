# Test cases: feature switches (spec docs/specs/feature-switches.md)

| TC-ID | REQ | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-FS-1 | F1 | Read /v1/me as an admin of an existing team | All 23 new switches present and `true` | api | ✅ |
| TC-FS-2 | F2 | Super-admin turns off messages, vsummary, trace, winPlan, trend, search, meetings, surnames, addPhone, residence | Each endpoint 403 `feature_off`; volunteer change with mobile / residence 403 | api | ✅ |
| TC-FS-3 | F2/F3 | trend "volunteers only", admin opens trend; then "everyone" | 403, then 200 | api | ✅ |
| TC-FS-4 | F2 | Turn messages / vsummary back On | Summary 200 again | api | ✅ |
| TC-FS-5 | F1 | Compare super-admin switch list with server FEATURE_KEYS | Same set; every switch has a name | unit | ✅ |
| TC-FS-6 | F2 | Build phone/website menus with winPlan, trace, search, places, meetings, needs, trend Off; langSwitch / callList Off for a volunteer | Those items gone, Team still there; Call list needs Poll and Call list | unit | ✅ |
| TC-FS-7 | F2 | Open a page whose switch is Off | "Switched off" note with Back; On → page shows | ui | ✅ |
| TC-FS-8 | F2 | Voter card, top bar, dashboard, slip, team read their switches | Each checks its own key | unit | ✅ |
| TC-FS-9 | F2 | Live local API: each of 7 features On → works, Off → 403 + /v1/me false, back On → works; who=volunteer for admin; team restored | 56/56 checks pass | api (validation) | ✅ |
| TC-FS-10 | F1 | Production after deploy (read-only): teams' switches, data fingerprint | No team has anything off; 83/83 tables identical | manual | ✅ |
| TC-FS-11 | F2 | Owner: on the Features tab turn off e.g. Win plan + WhatsApp, open the admin / volunteer app | Menu item and button gone; back On → back | manual | pending owner |
