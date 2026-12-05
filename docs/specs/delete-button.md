# Meeting sheet: red Delete, different Cancel  (REQ D1) · status: built

Owner 2026-12-04: "make delete option red and different the cancel button" — confirmed ("yes").

## D1
- Calendar meeting sheet (admin): **Delete** = red filled button with a bin icon, full width on its own row.
  **Cancel meeting** = light (tinted) button with an ✕ icon beside Edit — no longer red.
- Confirm dialogs: Delete action red, Cancel meeting action blue. Meetings & Events list dialog unchanged (already so).
- App only (`src/features/events/CalendarView.tsx`). Release: OTA + website after tests.
