/** TC-NB-1/2 (docs/test-cases/notifications.md). */
import en from '@/i18n/en.json';
import hi from '@/i18n/hi.json';
import pa from '@/i18n/pa.json';
import { badgeText, canSend, safeUrl, since } from './logic';

describe('N2 bell', () => {
  it('TC-NB-1 unread count: hidden at 0, the number, then 99+', () => {
    expect(badgeText(0)).toBe('');
    expect(badgeText(1)).toBe('1');
    expect(badgeText(99)).toBe('99');
    expect(badgeText(100)).toBe('99+');
  });
  it('time since and safe links', () => {
    const now = Date.parse('2026-12-04T12:00:00Z');
    expect(since('2026-12-04T11:59:40Z', now).unit).toBe('now');
    expect(since('2026-12-04T11:30:00Z', now)).toEqual({ unit: 'min', n: 30 });
    expect(since('2026-12-04T09:00:00Z', now)).toEqual({ unit: 'h', n: 3 });
    expect(since('2026-12-01T12:00:00Z', now)).toEqual({ unit: 'd', n: 3 });
    expect(safeUrl('/admin/team')).toBe('/admin/team');
    expect(safeUrl('https://evil.example')).toBe('/');
    expect(safeUrl('//evil.example')).toBe('/');
  });
});

describe('N3 send message', () => {
  it('needs people and one message of the right length', () => {
    expect(canSend(0, 'thanks', '')).toBe(false);
    expect(canSend(3, 'thanks', '')).toBe(true);
    expect(canSend(3, null, '')).toBe(false);
    expect(canSend(3, null, 'Come at 9')).toBe(true);
    expect(canSend(3, null, 'x'.repeat(301))).toBe(false);
  });
});

describe('TC-NB-2 strings', () => {
  const keys = ['notif.title', 'notif.open', 'notif.unread_one', 'notif.unread_other', 'notif.empty', 'notif.more', 'notif.now', 'notif.min', 'notif.h', 'notif.d',
    'tmsg.button', 'tmsg.title', 'tmsg.to', 'tmsg.kind.all', 'tmsg.kind.zones', 'tmsg.kind.blocks', 'tmsg.kind.areas', 'tmsg.kind.booths', 'tmsg.kind.people',
    'tmsg.pick', 'tmsg.picked', 'tmsg.goes_one', 'tmsg.goes_other', 'tmsg.message', 'tmsg.own', 'tmsg.ownLabel', 'tmsg.chars', 'tmsg.send',
    'tmsg.confirm_one', 'tmsg.confirm_other', 'tmsg.confirmText', 'tmsg.sent_one', 'tmsg.sent_other', 'tmsg.left', 'tmsg.none', 'tmsg.search',
    'tmsg.tpl.meet_voters', 'tmsg.tpl.team_meeting', 'tmsg.tpl.send_work', 'tmsg.tpl.thanks', 'tmsg.paused'];
  const get = (o: unknown, k: string) => k.split('.').reduce<unknown>((x, p) => (x as Record<string, unknown> | undefined)?.[p], o);
  it.each([['en', en], ['hi', hi], ['pa', pa]])('%s has every key', (_l, json) => {
    for (const k of keys) expect(typeof get(json, k)).toBe('string');
  });
});
