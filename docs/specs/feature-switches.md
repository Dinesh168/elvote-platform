# Feature switches for every feature and button  (REQ F1–F4) · status: built

## Goal
The super-admin can turn every feature, dashboard tile group and voter-card button on or off per team, and choose who gets it
(everyone / admins only / volunteers only). Off means hidden in the app and website **and** refused by the server.

## Users & entry points
Super-admin → Platform → a customer (team) → **Features** tab. Admins and volunteers only see the result.

## Requirements
### F1 A switch for every feature and button
- 23 new switches added to the 15 existing (38 in all), grouped on the Features tab:
  - Field work: tasks, surnames, houses, slip, addPhone, residence, help, tips, voice, langSwitch
  - Polling day: poll, callList, boothGps
  - Team: issues, meetings, messages, needs, vsummary, bell
  - Analysis: reports, trend, map, zones, winPlan, trace, search, places
  - Dashboard tiles: dashBooths, dashHouses, dashPhones, dashAge, dashGender, dashTeam, dashLast
  - Voter card buttons: callBtn, whatsapp, shareSlip, copyEpic
- A missing key counts as **On**, so every existing team keeps everything (no migration, no data change).
- Acceptance: Given an existing team, when /v1/me is read, then all 23 new switches are `true`.

### F2 Off hides and refuses
- App and website: menu items (phone side menu and website sidebar come from one list), the bell, language pill and rows,
  dashboard tile groups, Booths tiles, "Last election" line, Message volunteers buttons, volunteer summary on tap
  (falls back to Call, as before), voter-card Call / WhatsApp / copy EPIC, slip share buttons, Houses mode, Call list.
- Pages opened from an old link show "Switched off" with Back (FeatureGate): message, needs, calendar, win plan, trace,
  search, places, call list.
- Server answers 403 `feature_off` for: team message + remind (messages), volunteer summary (vsummary), trace, win plan,
  trend, search, meetings (all event routes), surnames, and voter changes setting mobile (addPhone) or residence.
- "Who gets it" is enforced by the server too (`requireFeature` uses the role-aware `effectiveFeatures`; fixes BUG-111).

### F3 Per team + who
- Each switch row: tap to cycle everyone → admins only → volunteers only; the toggle turns it on / off.

### F4 Presets
- Basic: core field work (tasks, surnames, issues, houses, slip, addPhone, residence, langSwitch, bell, voter card buttons).
- Pro: Basic + map, zones, help, boothGps, meetings, messages, needs, vsummary, reports, trend, winPlan, trace, search,
  places and all dashboard tile groups. All: everything. A preset only fills the switches; Save stores them.

## Data / API changes
- No schema change. `party_constituencies.features` jsonb gains keys only when the super-admin saves.
- `FEATURE_KEYS` (backend-v2/src/lib/access.ts) +23 keys; PATCH /v1/admin/customers/:id accepts them.

## Non-functional
- Security: server-side refusal, not only hidden UI. Tenant isolation unchanged (per party_constituency).
- Offline: switches arrive with /v1/me and are cached like the rest of the session.
- i18n: names, notes, group titles and the "Switched off" page in English, Hindi, Punjabi.
- A11y: each switch has an accessibility label; who-row has a hint.

## Known gaps
- Switching off hides features immediately on the server; a phone that is offline sees the change at its next /v1/me.
- Dashboard tiles are hidden in the app only (their numbers come from the shared booth stats, which other pages use).

## Out of scope
- Per-person switches (the per-person Access sheet already covers mark / phones / poll day).
