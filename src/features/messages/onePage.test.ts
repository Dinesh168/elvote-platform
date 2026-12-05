/** TC-MD-2..5 (docs/test-cases/message-one-page.md). */
import fs from 'node:fs';
import path from 'node:path';
import { i18n } from '@/i18n';
import { needsCount, type BoothStatRow } from '@/features/easy/logic';
import { deliveryLine } from './logic';

const app = (p: string) => path.join(__dirname, '../../app', p);
const read = (p: string) => fs.readFileSync(app(p), 'utf8');

describe('R1 one message page', () => {
  it('TC-MD-2 /admin/message exists once; remind only redirects', () => {
    expect(fs.existsSync(app('admin/message.tsx'))).toBe(true);
    expect(fs.existsSync(app('admin/(more)/message.tsx'))).toBe(false);
    const remind = read('admin/(dashboard)/remind.tsx');
    expect(remind).toContain('Redirect');
    expect(remind).toContain("from: 'quiet'");
    expect(remind).not.toContain('MessageVolunteers');
  });
});

describe('R4 delivery line', () => {
  it('TC-MD-3 says how many got it on the phone and how many only in the app', async () => {
    await i18n.changeLanguage('en');
    expect(deliveryLine(i18n.t.bind(i18n), 20, 15, 5)).toBe('Sent to 20 · 15 on their phone · 5 only in the app');
    expect(deliveryLine(i18n.t.bind(i18n), 3, 3, 0)).toBe('Sent to 3 · 3 on their phone');
  });
});

describe('R3 devices registered on every app start', () => {
  it('TC-MD-4 volunteer and admin layouts register for notifications', () => {
    expect(read('(tabs)/_layout.tsx')).toContain('registerPush(');
    expect(read('admin/_layout.tsx')).toContain('registerPush(');
  });
});

describe('N1 Needs you today', () => {
  it('TC-MD-5 count = booths with nobody out today + quiet volunteers; not on the dashboard any more', () => {
    const b = (metToday: number) => ({ metToday } as BoothStatRow);
    expect(needsCount([b(0), b(3), b(0)], 4)).toEqual({ nobody: 2, quiet: 4, total: 6 });
    expect(needsCount([], 0)).toEqual({ nobody: 0, quiet: 0, total: 0 });
    const place = fs.readFileSync(path.join(__dirname, '../easy/admin/PlaceView.tsx'), 'utf8');
    expect(place).not.toContain("t('easy.needsYou')");
  });
});
