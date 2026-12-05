/** TC-WS-1..3 (docs/test-cases/whatsapp-slip.md). */
import { slipText, waLink } from './slip';

describe('WhatsApp slip', () => {
  it('TC-WS-1 link to the voter’s chat with the text', () => {
    expect(waLink('9876543210', 'Hi & bye')).toBe('https://wa.me/919876543210?text=Hi%20%26%20bye');
  });
  it('TC-WS-2 only a real 10-digit mobile gets a link', () => {
    for (const m of [undefined, '', '12345', 'XXXXXX3210', '5876543210']) expect(waLink(m, 'x')).toBeNull();
    expect(waLink('+91 98765 43210', 'x')).toBe('https://wa.me/919876543210?text=x');
  });
  it('TC-WS-3 template first, else the slip lines', () => {
    expect(slipText('Dear {name}, S.No {sno}', { name: 'Manpreet', sno: 239, booth: 112 } as never, null, ['Name: Manpreet'])).toBe('Dear Manpreet, S.No 239');
    expect(slipText(null, { name: 'Manpreet', sno: 239, booth: 112 } as never, null, ['JVP', 'Name: Manpreet'])).toBe('JVP\nName: Manpreet');
  });
});
