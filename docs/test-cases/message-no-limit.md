# Test cases: no limit on team messages (spec docs/specs/message-no-limit.md)

| TC-ID | REQ | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-ML-1 | R1 | 10 messages already today, send an 11th | 200, sent | api | ✅ |
| TC-ML-2 | R2 | Message a volunteer, then send a different message to them | Both delivered; skipped empty; preview counts them | api | ✅ |
| TC-ML-3 | D2 | Same message to the same people twice within a minute | Second 409 already_sent; a different message still goes | api | ✅ |
| TC-ML-4 | R3 | Remind twice with different templates; then same template again at once | 200, 200, then 409 already_sent | api | ✅ |
| TC-ML-5 | D3 | Send result | phones + appOnly = sent | api | ✅ |
| TC-ML-6 | R1 | Message page with no `left` in the preview | No "left today" / limit line; Send enabled | unit | ✅ |
| (changed) | R1–R3 | TC-MT-18, TC-TM-6, TC-MV-6, TC-MV-7 now expect no limit | updated with the spec | api | ✅ |
