# In-app notifications + team messages  (REQ N1, N2, N3) · status: built

Owner 2026-12-04 (relayed from the field): push notices vanish once swiped; admins and volunteers want to see them again
in the app, and admins want to message their team by booth / block / zone. Confirmed with all defaults ("done- once deploy then tell me").

## N1 Every notice is also stored (backend)
- Every notice sent through `notify()` is stored once per recipient, in that person's language, even when they have no phone
  registered for push: volunteer / admin requests, approved, not approved, access removed, "Send alert" reminders
  (booth needs you / few days left / call me), meeting reminders, team messages.
- Message text only: title, body, the screen to open. No voter data.
- A person can only ever read and mark their own. Deleted after 90 days (hourly job); deleted at once with the account.
- Not included: polling-day presence alerts (location data, own 30-day rule, own screen).

## N2 Bell + Notifications page (app, admins and volunteers)
- 🔔 in the top bar with a red count of unread (99+ cap). Checked when the app comes to the front and every 60 s.
- Page: newest first, unread rows bold with a dot, time ago. Opening the page marks all read. Tapping a row opens its screen.
- Empty: "No notifications yet". Pull to refresh; "Load more" after 30.

## N3 Team → Send message (admins only)
- Audience: whole team / zones / blocks / areas / booths / chosen volunteers (multi-pick, searchable).
- "Goes to N volunteers" updates as the audience changes (preview call). Paused volunteers are left out. 0 → cannot send.
- Message: one of 4 ready-made messages (shown and delivered in each volunteer's language) or own text, 1–300 characters,
  sent exactly as written.
- Confirm dialog "Send to N volunteers?", then push + stored notice. One-way (no replies).
- At most 10 messages per team per India day (429 `message_limit`). Each send is audited (`team.message`, count + audience kind; not the text).

## Data / API
- core `notifications` (id, user_id, party_constituency_id, type, title, body, url, created_at, read_at).
- core `team_messages` (id, party_constituency_id, sent_by, audience_kind, template, text, recipients, created_at) for the daily limit.
- `GET /v1/notifications?before=&limit=` · `GET /v1/notifications/unread` · `POST /v1/notifications/read {ids?}`
- `POST /v1/m/:mid/team/message {audience:{kind, ids}, template | text, preview?}` → `{ count, sent }`.
- Migration `core/016_notifications.sql`, additive.

## Non-functional
- Indexed by (user_id, created_at) and unread partial index; the bell call is one indexed count.
- Recipients resolved in SQL (bound parameters); a team of 1,000 is one insert.
- Free text is stored as plain text and rendered as text (no HTML). en/hi/pa strings; 48 px targets; screen-reader labels on the bell ("3 unread notifications").
