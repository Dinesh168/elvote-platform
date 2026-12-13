# Sign in with Apple  (REQ O1–O6, B1, B2) · status: built (2026-12-13; O6 website check pending)

Owner request (2026-12-13): "can we give an option to login with apple id for iphone products" → confirmed: "give iphone id login
only to ios build application".

## Goal
iPhone users of the installed ElVote app can sign in with their Apple ID. This is also an App Store requirement: an app that
offers Google sign-in must offer Sign in with Apple (App Review Guideline 4.8), and an app with account deletion must revoke the
Apple sign-in when the account is deleted (5.1.1(v)).

## Owner decisions

| # | Decision |
|---|---|
| ASD1 | **Only in the iOS app build** `in.champn.elvotemax` (owner 2026-12-13: the demo iOS id `in.champn.elvote.demo` is not used; leave it unchanged). Not on the website, not on Android, not in Expo Go (Expo Go's Apple token is for Expo's app id, which our Firebase project does not accept). |
| ASD2 | **No automatic merge.** If the Apple email already belongs to an account that signs in with Google, the app says "This email signs in another way. Try Continue with Google." (Firebase `account-exists-with-different-credential` / server `email_taken`). |
| ASD4 | **Website too** (owner 2026-12-13). Same Apple ID → same Firebase id → same account as on the iPhone. **Android: no** (owner: "leave the android") — the Android app keeps Google + email only. Expo Go has no Apple button. |
| ASD3 | **Name:** the name Apple shares on the first sign-in is passed to Firebase. If Apple shares none, the existing profile step (`/register`, name + mobile) collects it, as for every new account. |

## Users & entry points
- Everyone (volunteer, admin, super-admin) on an iPhone with the installed app: the sign-in screen (`/login`).
- Delete account (`/delete-account`) for people who signed in with Apple.

## Requirements

### O1 Apple button on iPhone
- Behaviour: in Firebase mode, on iOS, outside Expo Go, the sign-in screen shows Apple's own black **Sign in with Apple** button
  (`expo-apple-authentication`, `AppleAuthenticationButton`) above **Continue with Google** — the iPhone app offers both
  (owner 2026-12-13: "ios app should get both option login with google and as well apple id"), then email + password. Tapping it opens Apple's sheet
  (Face ID / Apple ID password); on success the app sends the Firebase ID token to `POST /v1/auth/firebase` and lands where it
  does for Google.
- Hidden on the create-account and forgot-password views (the same as Google).
- Acceptance: Given an iPhone build, When I tap Sign in with Apple and approve, Then I am signed in and land on my home (or the
  profile step if I am new).
- Edge cases: Android, web and Expo Go never show the button. Offline → "No internet" message (Firebase `network-request-failed`).

### O2 New and returning users
- Behaviour: the server finds the account by Firebase uid; on the first sign-in a verified email that matches an account without
  a Firebase uid is linked (same as Google, accounts-access AC1/AC4). A new email creates a new account.
- Acceptance: Given I signed in with Apple before, When I sign in with Apple again (even after deleting and reinstalling the app),
  Then I get the same account, team and role.

### O3 Hide My Email
- Behaviour: an Apple private relay address (`…@privaterelay.appleid.com`) is a verified email and is accepted and stored like any
  other. The full name from Apple's first authorization is passed into the Firebase credential.
- Acceptance: Given I choose "Hide My Email", When I sign in, Then my account is created with the relay address and I complete the
  profile step as usual.

### O4 Delete account
- Behaviour: for an Apple account, the delete screen says "To confirm, you will sign in with Apple once more." Confirm opens Apple's
  sheet; the fresh token goes to `POST /v1/me/delete` (AC13 freshness check, unchanged). After the server accepts the deletion,
  the app revokes the Apple authorization (`revokeToken(authorizationCode)`) and signs out.
- Acceptance: Given an Apple account, When I delete it, Then the deletion is requested (7-day undo unchanged) and ElVote no longer
  appears under iPhone Settings → Apple ID → Sign in with Apple.
- Edge cases: revocation failing (offline after the server call) does not undo or block the deletion; it is best-effort.
  Cancelling the Apple sheet shows nothing and deletes nothing.

### O5 Errors, language, accessibility
- Behaviour: cancelling Apple's sheet (`ERR_REQUEST_CANCELED`) shows no error. Other failures show the existing plain messages
  (`authMessage`). New strings in en, hi, pa. The button has an accessibility label in the app language. The text inside Apple's
  button is drawn by iOS in the phone's language (Apple does not allow changing it).

### O6 Website: Sign in with Apple
- Behaviour: the website's sign-in page shows a black **Sign in with Apple** button (Apple logo + text, Apple's style) above
  Continue with Google. It opens Apple's sign-in in a pop-up (Firebase `OAuthProvider('apple.com')`, scopes email + name);
  when pop-ups are blocked it goes to Apple and back (redirect), like Google. Then the same server sign-in as the iPhone.
- Delete account (website, Apple user): "sign in with Apple once more" → Apple pop-up (re-authentication) → server deletion →
  the Apple sign-in is revoked (`revokeAccessToken`, best effort).
- Acceptance: Given the website on any browser, When I sign in with the same Apple ID I used on the iPhone, Then I get the same
  account (same team and role).

### B2 Apple sign-in without an email (fix, 2026-12-13)
- Found on the first TestFlight build (12): Firebase created the Apple user with **no email** (console identifier "-"), so the
  server answered `email_unverified` ("Open the link we emailed you…") and the person could not sign in.
- Behaviour: for `apple.com` only, the email is optional (Apple has already verified the Apple ID; the account is found by the
  Firebase uid). An Apple email is used — to link an existing account and to store it — only when Firebase marks it verified;
  otherwise the account is created with no email (like mobile sign-in accounts). Google and email/password are unchanged:
  they still need a verified email.
- Acceptance: Given an Apple token without an email, When it is sent to `POST /v1/auth/firebase`, Then 200 and a new account
  with no email; the same uid later gets the same account. An unverified Apple email is not stored and links nothing.

### B1 Server accepts Apple
- Behaviour: `apple.com` joins the allowed Firebase sign-in providers (`google.com`, `password`). The same checks apply: token for
  our Firebase project, verified email (Apple: see B2). The refusal message for other providers becomes "Sign in with Google, Apple or your email."
- Acceptance: an `apple.com` token with a verified email returns a session; a `phone` token is still refused with
  `provider_not_allowed`.

## Data / API changes
- No DB change, no migration. `POST /v1/auth/firebase` and `POST /v1/me/delete` accept `apple.com` tokens.
- Client: `expo-apple-authentication`, `expo-crypto` (nonce). Config (iOS variant builds only): `ios.usesAppleSignIn: true`, plugin
  `expo-apple-authentication`. **Needs a new iOS build**; an OTA update cannot add a native module.

## Owner setup (outside the code)
**Done 2026-12-13:** App ID `in.champn.elvotemax` already had Sign in with Apple; Services ID `in.champn.elvotemax.signin`
created (domain `elvote-max.firebaseapp.com`, return URL `/__/auth/handler`); key "ElVote Sign in with Apple" (Key ID
`425MX8LLL4`, Team `KJR9MAUV8B`) created and downloaded by the owner; Firebase Apple provider enabled with those values
(private key pasted by the owner). Demo App ID untouched. Existing Expo push key untouched.

Sign-in alone needs only "Enable"; revoking the Apple sign-in on account deletion (O4, App Store 5.1.1(v)) also needs the
Services ID + OAuth code flow fields.
1. Apple Developer → Identifiers → `in.champn.elvotemax` → **Sign In with Apple** (already enabled, checked 2026-12-13)
   (https://developer.apple.com/account/resources/identifiers/list). EAS can also do this during `eas build`.
2. Apple Developer → Keys → + → Sign in with Apple (primary App ID `in.champn.elvotemax`) → download the .p8 once (never in git),
   note the Key ID (https://developer.apple.com/account/resources/authkeys/list). Team ID: https://developer.apple.com/account.
3. Apple Developer → Identifiers → + → Services IDs (e.g. `in.champn.elvotemax.signin`) → Sign in with Apple → domain
   `elvote-max.firebaseapp.com`, return URL `https://elvote-max.firebaseapp.com/__/auth/handler`.
4. Firebase → https://console.firebase.google.com/project/elvote-max/authentication/providers → Apple → Enable; fill Services ID,
   Team ID, Key ID, private key (.p8 contents).
5. Build: `eas build -p ios --profile <release|demo>` with the usual APP_VARIANT / EAS_PROJECT_ID.

## Non-functional requirements (elvote-production)
- Security: a one-time random nonce per request (SHA-256 sent to Apple, raw nonce to Firebase) prevents token replay. The server
  verifies the Firebase token itself and never trusts the client's provider claim. No new secrets in git.
- Privacy (DPDP): we receive only name + email (possibly a relay address). No voter data involved; nothing logged.
- Offline: sign-in needs the network (as with Google); a clear message is shown.
- Performance: no change to app start; the Apple module loads only on iOS.
- Accessibility: Apple's button is 50 pt high (≥ 44 pt), with an accessibility label; works at 130% font size (the button scales
  with iOS Dynamic Type).
- i18n: en, hi, pa strings added.
- Store compliance: Guideline 4.8 (Apple sign-in offered alongside Google) and 5.1.1(v) (revocation on account deletion).

## Known gaps
- Android has no Sign in with Apple (ASD4). Someone who also uses Android should use Continue with Google everywhere.
- The phone tests need a real iPhone build (owner's Apple login). Automated tests cover the logic with mocks.
- Apple's button text follows the phone's language, not the language chosen in the app.

## Out of scope
- Linking an Apple sign-in to an existing Google account.
