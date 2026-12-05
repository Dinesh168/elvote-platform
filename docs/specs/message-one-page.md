# One message page that reaches the phone + "Needs you today" in the menu  (REQ R1–R4, N1) · status: built (TC-MD-6, TC-MD-7 pending)

Owner requests 2026-12-05; owner "confirm" (defaults: delivery counts yes, owner tests a real push after deploy, Needs you today = side-menu item with a badge).

## R1 One page

- Team → Send message, Dashboard → Quiet volunteers (now in Needs you today) and place pages → Message volunteers all open **one** route `/admin/message`
  (outside any tab's history, so Back returns to where it was opened). Who is pre-ticked depends on `from` (team / quiet / place) and the place; the admin can change it.
- `/admin/remind` only redirects to `/admin/message?from=quiet` (old links and older app versions keep working). `(more)/message.tsx` is removed.

## R2 Two ways to arrive

- Every message is stored as an in-app notice (🔔) and pushed to every registered device of each chosen volunteer (Android / iPhone through Expo, browsers through Web Push). Already true on the server; R3 makes sure devices are registered.

## R3 Devices always registered

- Phones: the app registers for notifications every time a signed-in volunteer or admin opens it (volunteer tabs and admin layouts), so sign-out, reinstall or a new phone no longer stop notifications.
- Website: an "Allow notifications" card on volunteer Me and admin Settings (the browser asks only after a tap); hidden once allowed or where not possible.

## R4 Delivery shown

- `POST /v1/m/:mid/team/message` (send) also returns `phones` (chosen volunteers with a registered device) and `appOnly`.
- The ✓ screen says "Sent to 20 · 15 on their phone · 5 only in the app".

## N1 Needs you today

- Removed from the dashboard. Side menu (admin) item "Needs you today" with a count badge (booths where nobody went out today + quiet volunteers), opening `/admin/needs`
  with the same items: booths with nobody out today → booth list (sorted by met today, lowest first); quiet volunteers → the message page with quiet volunteers ticked. "All good today" when both are 0.

## Non-functional

- No schema change. Text in en / hi / pa. Push text carries only the message (no voter data).
- Known gap: a real phone receiving the push can only be confirmed on a device (owner test after deploy).
