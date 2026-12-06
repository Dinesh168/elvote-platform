/** TC-LP-7 … TC-LP-11, TC-LP-15 (docs/test-cases/leader-photo.md): one team photo on Profile, Settings row and side menu. */
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, render as rtlRender, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const render = (ui: ReactElement) => rtlRender(<SafeAreaProvider initialMetrics={METRICS}>{ui}</SafeAreaProvider>);

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), canGoBack: () => false, replace: jest.fn() }, usePathname: () => '/x' }));
jest.mock('@/api/client', () => ({ API_MODE: 'http' }));
jest.mock('@/features/session/session', () => ({ loadMe: jest.fn(async () => ({})), logout: jest.fn(), rolesOf: () => ['admin'] }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: [] })) }));
const mockRemove = jest.fn(async (_mid: string) => ({ ok: true }));
jest.mock('@/api/adminApi', () => ({ adminApi: { removeLeaderPhoto: (mid: string) => mockRemove(mid), uploadLeaderPhoto: jest.fn() } }));
let mockMembership: Record<string, unknown> | null = null;
let mockUser: Record<string, unknown> = {};
jest.mock('@/stores/session', () => {
  const state = () => ({ me: { user: mockUser, memberships: [] } });
  const useSession = Object.assign((sel: (s: ReturnType<typeof state>) => unknown) => sel(state()), { getState: state });
  return { useSession, useActiveMembership: () => mockMembership };
});

// eslint-disable-next-line import/first
import { ProfileRow, ProfileView } from './ProfileView';

const team = (role: 'admin' | 'volunteer', photo: string | null = '/files/c.jpg') => ({
  id: 'm1', role, partyName: 'Indian National Congress', acNo: 151, acName: 'Kharar', features: {},
  look: { candidateName: 'Brinder Singh Dhillon', candidatePhotoUrl: photo, ballotNo: 3, slogan: 'Kharar first' },
});

afterEach(async () => { await cleanup(); mockRemove.mockClear(); });

describe('leader photo', () => {
  it('TC-LP-7 admin Profile with a team photo: photo, Change + Remove, own name big', async () => {
    mockMembership = team('admin');
    mockUser = { name: 'Suresh Kumar', email: 's@example.com' };
    await render(<ProfileView />);
    expect(screen.getByTestId('leader-photo-img')).toBeTruthy();
    expect(screen.getByText('Change photo')).toBeTruthy();
    expect(screen.getByText('Remove photo')).toBeTruthy();
    expect(screen.getByText('Suresh Kumar')).toBeTruthy();
    expect(screen.queryByText('SK')).toBeNull();
  });

  it('TC-LP-8 admin Profile without a photo: initials, Add photo, no Remove', async () => {
    mockMembership = team('admin', null);
    mockUser = { name: 'Suresh Kumar' };
    await render(<ProfileView />);
    expect(screen.queryByTestId('leader-photo-img')).toBeNull();
    expect(screen.getByText('SK')).toBeTruthy();
    expect(screen.getByText('Add photo')).toBeTruthy();
    expect(screen.queryByText('Remove photo')).toBeNull();
  });

  it('TC-LP-9 tap the photo: full screen, Close shuts it', async () => {
    mockMembership = team('admin');
    mockUser = { name: 'Suresh Kumar' };
    await render(<ProfileView />);
    expect(screen.queryByTestId('leader-viewer')).toBeNull();
    await fireEvent.press(screen.getByTestId('leader-photo'));
    expect(screen.getByTestId('leader-viewer')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByTestId('leader-viewer')).toBeNull();
  });

  it('TC-LP-10 Remove asks first; Cancel keeps it; Remove calls the API once', async () => {
    mockMembership = team('admin');
    mockUser = { name: 'Suresh Kumar' };
    await render(<ProfileView />);
    await fireEvent.press(screen.getByText('Remove photo'));
    expect(screen.getByText('Remove the team photo? Everyone in the team stops seeing it.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cancel'));
    expect(mockRemove).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Remove photo'));
    await fireEvent.press(screen.getByTestId('leader-remove-confirm'));
    expect(mockRemove).toHaveBeenCalledTimes(1);
    expect(mockRemove).toHaveBeenCalledWith('m1');
  });

  it('TC-LP-11 volunteer Profile: own name big, "Your leader" with the candidate, no change buttons', async () => {
    mockMembership = team('volunteer');
    mockUser = { name: 'Ramesh Kumar', mobile: '9800000012' };
    await render(<ProfileView />);
    expect(screen.getByText('Ramesh Kumar')).toBeTruthy();
    expect(screen.getByText(/^your leader$/i)).toBeTruthy();
    expect(screen.getByText('Brinder Singh Dhillon')).toBeTruthy();
    expect(screen.getByTestId('leader-photo-img')).toBeTruthy();
    expect(screen.queryByText('Change photo')).toBeNull();
    expect(screen.queryByText('Add photo')).toBeNull();
    expect(screen.queryByText('Remove photo')).toBeNull();
  });

  it('TC-LP-11b volunteer Profile, team without a candidate: no "Your leader"', async () => {
    mockMembership = { ...team('volunteer'), look: { candidateName: null, candidatePhotoUrl: null } };
    mockUser = { name: 'Ramesh Kumar' };
    await render(<ProfileView />);
    expect(screen.queryByText(/^your leader$/i)).toBeNull();
  });

  it('TC-LP-15 admin Settings row shows the team photo; side menu uses the same avatar', async () => {
    mockMembership = team('admin');
    mockUser = { name: 'Suresh Kumar' };
    await render(<ProfileRow />);
    expect(screen.getByTestId('me-avatar-img')).toBeTruthy();
    const menu = fs.readFileSync(path.join(__dirname, '../shell/SideMenu.tsx'), 'utf8');
    expect(menu).toMatch(/<MeAvatar\b/);
  });
});
