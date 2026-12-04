# Test cases: voter slip on WhatsApp (spec docs/specs/whatsapp-slip.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-WS-1 | W1 | waLink('9876543210', 'Hi & bye') | `https://wa.me/919876543210?text=Hi%20%26%20bye` | unit |
| TC-WS-2 | W1/W2 | waLink with '', '12345', masked 'XXXXXX3210', '+91 98765 43210' | null, null, null, link with 919876543210 | unit |
| TC-WS-3 | W1 | slip text uses the customer template when set, else slip lines | as stated | unit |
| TC-WS-4 | W1 | iPhone + Android: voter with number → WhatsApp button | voter's chat opens with the text | manual |
| TC-WS-5 | W2 | voter without number → Send slip PDF | share sheet, WhatsApp asks whom | manual |
