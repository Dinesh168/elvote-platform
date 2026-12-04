# Test cases: show password
Spec `docs/specs/show-password.md`. App test `src/design/components/Field.test.tsx`.

| TC-ID | REQ | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-SP-1 | P1 | Render Field with secureTextEntry + reveal | input is secure; button "Show password" | unit | |
| TC-SP-2 | P1/P2 | Tap the eye | input not secure, text kept; button "Hide password" | unit | |
| TC-SP-3 | P1 | Field without reveal | no eye button | unit | |
| TC-SP-4 | P1 | Sign in, Create account, Delete account on phone + web | eye works | manual | |
