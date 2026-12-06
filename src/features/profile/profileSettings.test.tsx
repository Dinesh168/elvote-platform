/** TC-PS-3 … TC-PS-6, TC-PS-8 … TC-PS-10 (docs/test-cases/profile-settings.md); TC-PP-12 (profile-photo.md). */
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, render as rtlRender, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const render = (ui: ReactElement) => rtlRender(<SafeAreaProvider initialMetrics={METRICS}>{ui}</SafeAreaProvider>);

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (p: string) => mockPush(p), back: jest.fn(), canGoBack: () => false, replace: jest.fn() }, usePathname: () => '/x' }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: [] })) }));
jest.mock('@/api/client', () => ({ API_MODE: 'http' }));
jest.mock('@/api/adminApi', () => ({ authApi: { uploadPhoto: jest.fn(), removePhoto: jest.fn() } }));
jest.mock('@/features/session/session', () => ({ loadMe: jest.fn(), logout: jest.fn(), rolesOf: () => ['volunteer'] }));
jest.mock('@/features/pollingDay/PushPrompt', () => ({ PushPrompt: () => null }));
jest.mock('@/features/pollingDay/PollingDayMe', () => ({ PollingDayMe: () => null }));
let mockMembership: Record<string, unknown> | null = null;
let mockUser: Record<string, unknown> = {};
jest.mock('@/stores/session', () => {
  const state = () => ({ me: { user: mockUser, memberships: [] } });
  const useSession = Object.assign((sel: (s: ReturnType<typeof state>) => unknown) => sel(state()), { getState: state });
  return { useSession, useActiveMembership: () => mockMembership };
});
let mockPending = 0;
jest.mock('@/features/sync/SyncStatus', () => ({
  useSyncStatus: () => (mockPending ? { label: `${mockPending} to send`, tone: 'wait', pending: mockPending, problems: 0, cfg: { mode: 'live', minutes: 0 } } : { label: 'Synced', tone: 'ok', pending: 0, problems: 0, cfg: { mode: 'live', minutes: 0 } }),
}));

// eslint-disable-next-line import/first
import { ProfileView } from './ProfileView';
// eslint-disable-next-line import/first
import { SyncBadge } from '@/features/sync/SyncBadge';
// eslint-disable-next-line import/first
import VolunteerSettings from '@/app/settings';

const team = (role: 'admin' | 'volunteer') => ({ id: 'm1', role, partyName: 'Indian National Congress', acNo: 50, acName: 'Kharar', features: {}, look: { candidateName: 'Brinder Singh Dhillon' } });
const src = (p: string) => fs.readFileSync(path.join(__dirname, '../..', p), 'utf8');

afterEach(async () => { await cleanup(); });

describe('profile and settings', () => {
  it('TC-PS-3 sync pill only while work is waiting', async () => {
    mockPending = 0;
    const a = await render(<SyncBadge />);
    expect(screen.queryByTestId('sync-badge')).toBeNull();
    await a.unmount();
    mockPending = 3;
    await render(<SyncBadge />);
    expect(screen.getByText('3 to send')).toBeTruthy();
    mockPending = 0;
  });

  it('TC-PS-4 volunteer Profile: own name, role · party, assembly, details, Settings, Sign out, Delete account', async () => {
    mockMembership = team('volunteer');
    mockUser = { name: 'Ramesh Kumar', mobile: '9800000012', photoUrl: null };
    await render(<ProfileView />);
    expect(screen.getByText('Ramesh Kumar')).toBeTruthy();
    expect(screen.getByText('Volunteer · Indian National Congress')).toBeTruthy();
    expect(screen.getAllByText('AC 50 · Kharar').length).toBeGreaterThan(0);
    expect(screen.getByText('9800000012')).toBeTruthy();
    expect(screen.queryByText('Brinder Singh Dhillon')).toBeNull(); // never the candidate as the big name
    expect(screen.getByText('Add photo')).toBeTruthy();
    await fireEvent.press(screen.getByText('Settings'));
    expect(mockPush).toHaveBeenLastCalledWith('/settings');
    expect(screen.getByText('Sign out')).toBeTruthy();
  });

  it('TC-PS-5 admin Profile: own name, Admin · party, email; Settings → /admin/more', async () => {
    mockMembership = team('admin');
    mockUser = { name: 'Brinder Singh Dhillon', email: 'b@example.com', mobile: null, photoUrl: null };
    await render(<ProfileView />);
    expect(screen.getByText('Admin · Indian National Congress')).toBeTruthy();
    expect(screen.getByText('b@example.com')).toBeTruthy();
    await fireEvent.press(screen.getByText('Settings'));
    expect(mockPush).toHaveBeenLastCalledWith('/admin/more');
  });

  it('TC-PS-10 / TC-PP-12 with a photo: Change / Remove; tap opens the large view', async () => {
    mockMembership = team('volunteer');
    mockUser = { name: 'Ramesh Kumar', photoUrl: '/files/aa.jpg' };
    await render(<ProfileView />);
    expect(screen.getByText('Change photo')).toBeTruthy();
    expect(screen.getByText('Remove photo')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('profile-photo'));
    expect(screen.getByLabelText('Close')).toBeTruthy();
  });

  it('TC-PS-6 volunteer Settings: you row → Profile, sync; no Sign out', async () => {
    mockMembership = team('volunteer');
    mockUser = { name: 'Ramesh Kumar', photoUrl: null };
    await render(<VolunteerSettings />);
    expect(screen.getByText('Ramesh Kumar')).toBeTruthy();
    expect(screen.getByText('Sync now')).toBeTruthy();
    expect(screen.queryByText('Sign out')).toBeNull();
    await fireEvent.press(screen.getByTestId('profile-row'));
    expect(mockPush).toHaveBeenLastCalledWith('/me');
  });

  it('TC-PS-8 / TC-PS-9 badges deleted; no spoken-help switch for the super-admin', () => {
    expect(src('features/home/Progress.tsx')).not.toMatch(/Badges/);
    expect(src('app/(tabs)/me.tsx')).not.toMatch(/Badges/);
    expect(src('app/platform/customer/[id].tsx')).not.toMatch(/'voice'/);
  });
});
