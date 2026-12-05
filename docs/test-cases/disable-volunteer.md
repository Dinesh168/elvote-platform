# Test cases: admin disables a volunteer (spec docs/specs/disable-volunteer.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-DV-1 | D1 | Amit disables Suresh (AC 66) | 200 `{ paused: true, pausedBy: 'admin' }`; team list shows paused | api |
| TC-DV-2 | D1 | Suresh calls voters, issues, changes/batch | 403 `paused` each | api |
| TC-DV-3 | D1 | Amit enables Suresh | Suresh's calls work again | api |
| TC-DV-4 | D1 | Amit disables an admin of his team | 403 `volunteers_only` | api |
| TC-DV-5 | D1 | Rekha (LSD AC 66) disables Suresh's membership via her team | 404 | api |
| TC-DV-6 | D1 | Suresh (volunteer) calls the route | 403 | api |
| TC-DV-7 | D1, D2 | Super-admin pauses Suresh; Amit tries to enable | 403 `paused_by_provider`; super-admin enables → ok | api |
| TC-DV-8 | D2 | Super-admin inside the team disables via team route | pausedBy `super_admin` | api |
| TC-DV-9 | D3 | after TC-DV-1/3 | audit `member.pause`, `member.unpause`, role admin | api |
| TC-DV-10 | D1 | Outbox drain answered 403 `paused` | queued changes moved to problems, none lost | unit |
| TC-DV-11 | D1 | Team page: Disable shows confirm; disabled row shows "Disabled" chip + Enable | as stated | manual (web) |
