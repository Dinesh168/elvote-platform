/** TC-WM-1, TC-WM-3 (docs/test-cases/whatsapp-mylocation.md). */
import en from '@/i18n/en.json';
import hi from '@/i18n/hi.json';
import pa from '@/i18n/pa.json';
import { waChat } from './slip';

it('TC-WM-1 opens the voter’s chat with no text, only for a real mobile', () => {
  expect(waChat('9876543210')).toBe('https://wa.me/919876543210');
  for (const m of [undefined, '', '12345', 'XXXXXX3210']) expect(waChat(m)).toBeNull();
});
it('TC-WM-3 slip button is “Send voter slip”; WhatsApp button has a label', () => {
  expect(en.easy.slip).toBe('Send voter slip');
  expect((hi as { easy: { slip: string } }).easy.slip).toBe('मतदाता पर्ची भेजें');
  expect((pa as { easy: { slip: string } }).easy.slip).toBe('ਵੋਟਰ ਪਰਚੀ ਭੇਜੋ');
  for (const d of [en, hi, pa] as { easy: { whatsapp?: string } }[]) expect(d.easy.whatsapp).toBeTruthy();
});
