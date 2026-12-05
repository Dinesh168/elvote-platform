# Voter slip on WhatsApp  (REQ W1–W3) · status: built 2026-11-29 (OTA aac1389d)

## Goal
Owner 2026-11-29: "share slip on WhatsApp not working; if the voter's number is there, go directly to his number with the
PDF attached and give the option to send; if not there, ask whom to send."

## Platform limits (explained to and accepted by the owner, decision B4)
- WhatsApp has no way for an app to open one person's chat **with a file attached** on iPhone (iOS allows only the share sheet).
- Android can (WhatsApp share intent with the number), but needs a native share module → **next APK** (W3).

## Requirements
### W1 Voter has a mobile number (over the air)
- Slip page: first button **"Send on WhatsApp to +91 98xxxxxx12"** → opens that voter's WhatsApp chat with the slip text
  filled in (customer's WhatsApp template if set, else the slip lines); the volunteer taps Send in WhatsApp.
  Second button **"Send slip PDF"** → share sheet with the PDF (pick WhatsApp → the voter).
- Hidden when the person's phone access is switched off (`deny phones`, numbers are masked) → treated as no number.
### W2 No number (over the air)
- **"Send slip PDF"** → share sheet with the PDF; WhatsApp then asks whom to send it to. **"Share as text"** stays.
### W3 Android: chat opens with the PDF attached (next APK)
- With the native share module, on Android the first button opens the voter's chat with the PDF attached. Not in this update.

## Acceptance
- Given a voter with mobile 9876543210, When the volunteer taps the WhatsApp button, Then `https://wa.me/919876543210?text=…`
  opens (WhatsApp) with the slip text. Given no / invalid / masked number, Then no WhatsApp-number button is shown.

## Non-functional
Number is used only on the volunteer's own action; nothing logged. Strings en/hi/pa. Web: wa.me opens WhatsApp Web.
## Known gap
Owner's report "not working" had no details (which phone / what happens); W1/W2 replace the old single share button.
