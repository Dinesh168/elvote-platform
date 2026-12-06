/** TC-FS-5..8 (docs/test-cases/feature-switches.md). */
import fs from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { i18n } from '@/i18n';
import { itemOn, webNav } from '@/features/shell/menu';

let mockFeatures: Record<string, boolean> = {};
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), canGoBack: () => false, replace: jest.fn() } }));
jest.mock('@/stores/session', () => ({ useActiveMembership: () => ({ id: 'm1', role: 'admin', features: mockFeatures }) }));
// eslint-disable-next-line import/first
import { FeatureGate } from './FeatureGate';

const t = i18n.t.bind(i18n);
const root = path.join(__dirname, '../../..');
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

describe('F1 the super-admin screen offers every switch the server knows', () => {
  it('TC-FS-5 app switch list = server FEATURE_KEYS', () => {
    const server = fs.readFileSync(path.join(root, 'backend-v2/src/lib/access.ts'), 'utf8');
    const block = server.slice(server.indexOf('export const FEATURE_KEYS'), server.indexOf('] as const;', server.indexOf('export const FEATURE_KEYS')));
    // spec profile-settings H2: spoken help ('voice') is removed from the app, so its switch is no longer listed.
    const keys = [...block.matchAll(/'(\w+)'/g)].map((m) => m[1]).filter((k) => k !== 'voice').sort();
    const cms = fs.readFileSync(path.join(root, 'src/app/platform/customer/[id].tsx'), 'utf8');
    const groups = cms.slice(cms.indexOf('const FEATURE_GROUPS'), cms.indexOf('const FEATURES:'));
    const listed = [...groups.matchAll(/'(\w+)'/g)].map((m) => m[1]).filter((k) => keys.includes(k)).sort();
    expect(listed).toEqual(keys);
    for (const k of keys) expect(t(`cms.feature.${k}`, { defaultValue: t(`easy.feat.${k}`) })).not.toMatch(/^(cms|easy)\./);
  });
});

describe('F2 Off hides it in the menus (phone and website)', () => {
  it('TC-FS-6 switched-off pages leave the menu; Call list needs Poll and Call list', () => {
    const has = { block: true, area: true };
    const off = { winPlan: false, trace: false, search: false, places: false, meetings: false, needs: false, trend: false };
    const nav = webNav('admin', t, { features: off, has, pollDay: true }).map((n) => n.path);
    for (const p of ['/admin/win-plan', '/admin/trace', '/admin/search', '/admin/booths-all?by=zone', '/admin/calendar', '/admin/needs', '/admin/trend']) expect(nav).not.toContain(p);
    expect(nav).toContain('/admin/team');
    const call = { href: '/call-list', label: 'x', icon: 'call', color: '#000', feature: ['poll', 'callList'] } as const;
    expect(itemOn(call as never, { poll: true, callList: false }, has)).toBe(false);
    expect(itemOn(call as never, { poll: true }, has)).toBe(true);
    const vol = webNav('volunteer', t, { features: { langSwitch: false, callList: false }, has }).map((n) => n.path);
    expect(vol).not.toContain('/language');
    expect(vol).not.toContain('/call-list');
  });
});

describe('F2 a switched-off page shows a short note', () => {
  it('TC-FS-7 FeatureGate', async () => {
    mockFeatures = { winPlan: false };
    await render(<SafeAreaProvider initialMetrics={METRICS}><FeatureGate k="winPlan"><></></FeatureGate></SafeAreaProvider>);
    expect(screen.getByText('Switched off')).toBeTruthy();
    mockFeatures = {};
    await render(<SafeAreaProvider initialMetrics={METRICS}><FeatureGate k="winPlan"><>{null}</></FeatureGate></SafeAreaProvider>);
    expect(screen.queryByText('Switched off')).toBeNull();
  });

  it('TC-FS-8 buttons and tiles check their switches', () => {
    const src = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
    const row = src('src/features/voters/VoterRow.tsx');
    for (const k of ['callBtn', 'whatsapp', 'copyEpic']) expect(row).toContain(`useFeature('${k}')`);
    const bar = src('src/features/shell/TeamBar.tsx');
    expect(bar).toContain("useFeature('bell')");
    // spec profile-settings H4: the language switch is in Settings (admin and volunteer), not the header.
    for (const f of ['src/app/settings.tsx', 'src/app/admin/(more)/more.tsx']) expect(src(f)).toContain("useFeature('langSwitch')");
    const place = src('src/features/easy/admin/PlaceView.tsx');
    for (const k of ['dashBooths', 'dashHouses', 'dashPhones', 'dashAge', 'dashGender', 'dashTeam', 'dashLast', 'messages', 'vsummary']) expect(place).toContain(`'${k}'`);
    expect(src('src/app/(tabs)/(voters)/slip.tsx')).toContain("useFeature('shareSlip')");
    expect(src('src/app/admin/team.tsx')).toContain('features?.messages');
  });
});
