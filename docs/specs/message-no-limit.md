# No limit on team messages and reminders  (REQ R1–R3) · status: built

## Goal
Owner 2026-12-06: remove the limiter on Send message. Admins can message their volunteers as often as they need.

## Users & entry points
Admin → Message volunteers (one page; also Needs you today → Remind). Volunteers receive the in-app notice and push.

## Requirements
### R1 No daily cap
- The "10 team messages a day" refusal (429 `message_limit`) and the "N left today" line are removed.
- Acceptance: Given 10 messages already sent today, when the admin sends another, then it is sent (200).

### R2 No 12-hour skip
- Every volunteer in the chosen group gets every message; nobody is "skipped" because of an earlier message.
- Preview counts everyone in the group (`skipped: 0`).
- Acceptance: Given a volunteer messaged a minute ago, when another message goes to them, then they get it.

### R3 Remind is the same
- The 12-hour wait on Remind (booth needs you / days left / call me) is removed.

### Decision 2: double-tap guard (kept)
- The exact same message (same ready-made message or same text) to the exact same people within **60 seconds** is refused
  with 409 `already_sent` ("This message was just sent. Wait a minute to send it again."). Any other message goes at once.

### Decision 3
- The result still shows how many got a phone / browser notification and how many only the in-app notice.

## Data / API changes
- No schema change. `team_messages` and `reminders_sent` keep recording every send (history, audit).
- POST /v1/m/:mid/team/message: no `message_limit` / `remind_limit`; new 409 `already_sent`; `left` no longer returned; `skipped` always empty.
- POST /v1/m/:mid/remind: no `remind_limit`; new 409 `already_sent`.

## Non-functional
- Abuse: only approved admins of the team can send; the double-tap guard stops accidental repeats; every send is audited.
- Push cost: Expo push has no per-message charge; volume per team stays small (team size ≤ a few hundred).

## Out of scope
- Scheduling messages; per-volunteer opt-out.
