# Test cases: one message page + Needs you today (spec docs/specs/message-one-page.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-MD-1 | R2, R4 | Send a team message to two volunteers, one with a registered phone. | Both get the in-app notice; one push sent; answer has phones 1, appOnly 1. | api |
| TC-MD-2 | R1 | Route files. | `/admin/message` exists once (admin root); `(more)/message.tsx` gone; `(dashboard)/remind.tsx` only redirects to `/admin/message?from=quiet`. | unit |
| TC-MD-3 | R4 | `deliveryLine(20, 15, 5)`. | "Sent to 20 · 15 on their phone · 5 only in the app" (en). | unit |
| TC-MD-4 | R3 | Volunteer tabs layout and admin layout source. | Both call `registerPush` when a membership is active. | unit |
| TC-MD-5 | N1 | `needsCount(booths, quiet)`; side menu (admin). | Count = booths with nobody out today + quiet; menu shows "Needs you today" with the count; dashboard no longer shows the box. | ui (unit) |
| TC-MD-6 | R2 | After deploy: owner's phone signed in as a volunteer; admin sends a message. | Phone shows the notification; 🔔 shows it too. | manual (owner) |
| TC-MD-7 | R1, N1 | Web phone width: Team → Send message → Back; Needs you today → Quiet volunteers → Back. | Back returns to Team / Needs you today. | manual |

## Results (2026-12-05)
- TC-MD-1 … TC-MD-5: **pass** (`backend-v2/test/99zzzzzzzzzzzzzzzzzzz-message-delivery.test.ts`, `src/features/messages/onePage.test.ts`, `src/features/shell/sideMenu.test.tsx`). Server 393/393, app 289/289; tsc clean.
- TC-MD-6 (real phone push), TC-MD-7 (Back): **owner / manual, pending**.
