# Test cases: notifications

| TC-ID | REQ | Steps | Expected | Type |
|---|---|---|---|---|
| TC-NT-1 | N1/N2 | list with limit=1, then before=<first createdAt> | newest first; before gives the next older one | api |
| TC-NT-2 | N1 | a user with no push token gets a notice | still stored | api |
| TC-NT-3 | N1 | another user lists notifications | does not see the first user's notices | api |
| TC-NT-4 | N1 | POST /read with ids, then without | those read; then all read; unread 0 | api |
| TC-NT-5 | N1 | notice older than 90 days, run purge | deleted; newer kept | api |
| TC-NT-6 | N1 | "Send alert" reminder | stored for each reminded volunteer | api |
| TC-TM-1 | N3 | preview whole team / booth 112 / zone / block / area / people | count of approved, unpaused volunteers there; nothing sent | api |
| TC-TM-2 | N3 | send template to booth 112 | volunteer gets push + stored notice in own language; audit row | api |
| TC-TM-3 | N3 | free text 301 chars / empty / none / both template and text | 422 validation | api |
| TC-TM-4 | N3 | volunteer calls send | 403 | api |
| TC-TM-5 | N3 | paused volunteer in the audience | not counted, not sent | api |
| TC-TM-6 | N3 | 11th message the same day | 429 message_limit | api |
| TC-TM-7 | N3 | audience with nobody | count 0, send → 422 no_recipients | api |
| TC-NB-1 | N2 | unread count label | 0 hidden, 1..99, 99+ | unit |
| TC-NB-2 | N2 | strings en/hi/pa | every new key present in all three | unit |
| TC-NB-3 | N2/N3 | bell, page, send message on the phone | as spec | manual |

Result 2026-12-04: TC-NT-1..6, TC-TM-1..7 pass (backend-v2/test/99zzzzzzzzzzzz-notifications.test.ts, 14 tests); TC-NB-1/2 pass (src/features/notifications/notifications.test.ts). Full suites: server 360/360, app 255/255; tsc and eslint clean. Requests / approvals use the same notify() path as TC-NT-6. TC-NB-3 to check on the phone after release.
