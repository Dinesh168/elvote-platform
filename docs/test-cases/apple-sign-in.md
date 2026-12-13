# Test cases: Sign in with Apple (spec `docs/specs/apple-sign-in.md`)

Status: ⬜ not run · ✅ pass · ❌ fail. Run 2026-12-13: server 463/463 (after B2 fix; was 460/460), app 435/435, tsc + eslint clean, web + iOS bundles build.
Manual cases need the owner's iPhone build.

Status key: api = vitest against test DBs; unit = jest; manual = real iPhone build (owner).

| ID | Req | Type | Steps | Expected | Status |
|---|---|---|---|---|---|
| TC-AS-B1-1 | B1, O2 | api | `POST /v1/auth/firebase` with an `apple.com` token, verified email, new uid | 200 with access + refresh token; user row has that email | ✅ |
| TC-AS-B1-2 | O2 | api | Same `apple.com` uid signs in again | Same user id | ✅ |
| TC-AS-B1-3 | O3 | api | `apple.com` token with a `…@privaterelay.appleid.com` email | 200; email stored lower-case | ✅ |
| TC-AS-B1-4 | B2 | api | `apple.com` token with an unverified email | 200; account created with **no** email (unverified email not stored) | ✅ |
| TC-AS-B2-1 | B2 | api | `apple.com` token with **no** email | 200; account with no email; same uid signs in again → same account | ✅ |
| TC-AS-B2-2 | B2 | api | `apple.com` unverified email equal to an existing unlinked account's email | 200; a separate account; the existing account stays unlinked | ✅ |
| TC-AS-B2-3 | B2 | api | `google.com` / `password` token with an unverified email (regression) | still 403 `email_unverified` | ✅ |
| TC-AS-M-6 | B2 | manual | TestFlight: Sign in with Apple on an Apple ID that Firebase shows with no email | Signs in; profile step asks name + mobile | ⬜ |
| TC-AS-B1-5 | B1 | api | `phone` token | 403 `provider_not_allowed`, message mentions Apple | ✅ |
| TC-AS-B1-6 | O2 | api | Account created by email (no uid); first Apple sign-in with that verified email | Linked to the existing account | ✅ |
| TC-AS-B1-7 | O4 | api | `POST /v1/me/delete` with a fresh `apple.com` token of the same uid | 200 with `dueAt` | ✅ |
| TC-AS-O1-1 | O1 | unit | Login, Firebase mode, `appleAvailable()` true → press "Sign in with Apple" | Apple, Google and email all shown; `authApi.firebase` gets the Apple token; landing | ✅ |
| TC-AS-O1-2 | O1 | unit | `appleAvailable()` false (Android app, Expo Go) | No Apple button | ✅ |
| TC-AS-O1-3 | O1 | unit | Create-account view | No Apple button | ✅ |
| TC-AS-O5-1 | O5 | unit | Apple sheet cancelled (`ERR_REQUEST_CANCELED`) | No error shown; server not called | ✅ |
| TC-AS-O5-2 | ASD2 | unit | Firebase `auth/account-exists-with-different-credential` | "This email signs in another way. Try Continue with Google." | ✅ |
| TC-AS-O5-3 | O5 | unit | i18n en/hi/pa key sets identical (existing i18n test) | pass | ✅ |
| TC-AS-CFG-1 | O1 | unit | app.config production + demo variants | `ios.usesAppleSignIn` true; plugin `expo-apple-authentication`; no variant → app.json unchanged | ✅ |
| TC-AS-O4-1 | O4 | unit | Delete account as an Apple user | Shows "sign in with Apple once more"; Delete enabled without a password; after success `revokeAppleAccess` called, then sign-out | ✅ |
| TC-AS-O4-2 | O4 | unit | Delete account, Apple sheet cancelled | No error; server not called; not signed out | ✅ |
| TC-AS-M-1 | O1 | manual | iPhone build → Sign in with Apple → Face ID | Lands on profile step (new) or home (existing) | ⬜ |
| TC-AS-M-2 | O3 | manual | First sign-in, choose Hide My Email | Account created; profile step asks name + mobile | ⬜ |
| TC-AS-M-3 | O4 | manual | Delete account as Apple user | Deletion notice; ElVote gone from Settings → Apple ID → Sign in with Apple | ⬜ |
| TC-AS-O6-1 | O6 | unit | Web button (AppleButton default) | Accessible button "Sign in with Apple", calls onPress, disabled while busy | ✅ |
| TC-AS-O6-2 | O6 | unit | Web `appleSignIn()` | `OAuthProvider('apple.com')` with scopes email + name → popup → ID token; popup blocked → redirect | ✅ |
| TC-AS-O6-3 | O6 | unit | Web `freshToken()` for an Apple user, then `revokeAppleAccess()` | Re-auth with Apple popup; revokeAccessToken called with the Apple access token | ✅ |
| TC-AS-M-4 | O6 | manual | Website (Chrome on Windows/Android, Safari): Sign in with Apple with the iPhone's Apple ID | Same account as on the iPhone; Google + email unchanged; Android app: still no Apple button | ⬜ |
| TC-AS-M-5 | O5 | manual | iPhone, app language Hindi, VoiceOver on, text size 130% | Button read with the Hindi label; layout fits | ⬜ |
