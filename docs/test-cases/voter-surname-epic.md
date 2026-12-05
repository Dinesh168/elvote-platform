# Test cases: surnames by booth, copy EPIC, marked voter stays

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-VSE-1 ✅ | O1 | surnames() on "Ram Patil", "Ram Kumar Patil", "Patil" | Patil ×3 | unit |
| TC-VSE-2 | A1 | Admin Surnames, Show = Booth, pick 12; Show = Zone, pick a zone; Show = Whole assembly | only that booth / zone / all | ui/manual |
| TC-VSE-3 ✅ | A1 | surnameScope() for assembly / zone / booth | API filter {} / {zone} / {booth} | unit |
| TC-VSE-4 | V1 | Web: tap EPIC | "EPIC copied" toast, clipboard has EPIC, card state unchanged | manual |
| TC-VSE-5 | V1 | single tap EPIC | no share sheet; card toggles once after 300 ms | unit |
| TC-VSE-5b | V1 | long-press EPIC; double tap EPIC | share sheet with EPIC; card never toggled | unit |
| TC-VSE-5d | V1 | tap on the name (rest of card) | card toggles at once | unit |
| TC-VSE-5c | V1 | Android/iOS: long-press / double tap on a phone | share sheet; single tap only opens the card | manual |
| TC-VSE-6 ✅ | V2 | visibleVoters with keep id not matching filter | voter kept | unit |
| TC-VSE-7 ✅ | V2 | keep set, filter changed | voter no longer kept | unit |
| TC-VSE-8 | V2 | Target list, mark Our, add phone, set Lives here, close card | card stays until closed, then leaves | manual |
| TC-VSE-9 ✅ | i18n | Switch to Hindi / Punjabi | new strings translated | unit (i18n.test) |

Manual on device after the update: TC-VSE-2, 4, 5, 8.
