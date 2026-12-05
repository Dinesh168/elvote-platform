/** spec notifications N2/N3: small rules shared by the bell, the page and Send message. */
export const MAX_TEXT = 300;

/** Bell badge: nothing for 0, the number up to 99, then 99+. */
export const badgeText = (n: number) => (n <= 0 ? '' : n > 99 ? '99+' : String(n));

/** "now" / minutes / hours / days since, for the list. */
export function since(iso: string, now = Date.now()): { unit: 'now' | 'min' | 'h' | 'd'; n: number } {
  const m = Math.floor((now - Date.parse(iso)) / 60_000);
  if (m < 1) return { unit: 'now', n: 0 };
  if (m < 60) return { unit: 'min', n: m };
  if (m < 24 * 60) return { unit: 'h', n: Math.floor(m / 60) };
  return { unit: 'd', n: Math.floor(m / 1440) };
}

/** A message can be sent: someone to send to and either a ready-made message or 1–300 characters of own text. */
export function canSend(count: number, template: string | null, text: string) {
  const own = text.trim().length;
  return count > 0 && (template ? own === 0 : own > 0 && own <= MAX_TEXT);
}

/** Only a relative app path is opened from a notice. */
export const safeUrl = (url: string) => (url.startsWith('/') && !url.startsWith('//') ? url : '/');
