# Show password (eye button)  (REQ P1–P2) · status: confirmed 2026-12-03

## Requirements
- **P1** Every password box a person types their own password into gets an eye button at the right: tap = show the
  password, tap again = hide. Starts hidden on every open. Screens: Sign in / Create account (`login.tsx`), Delete account.
  The super-admin pass key for clearing data stays hidden (no eye button).
- **P2** The button is at least 44×44, says "Show password" / "Hide password" to screen readers (en/hi/pa), and does not
  clear or move the typed text.

## Acceptance
Given the sign-in page with "abc123" typed, When the eye is tapped, Then the box shows "abc123" and the button reads
"Hide password"; tapped again, the text is hidden.
