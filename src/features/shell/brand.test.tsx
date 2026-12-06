/** TC-CF-10, TC-PS-1, TC-PS-2 (docs/test-cases/candidate-first.md, profile-settings.md): the header. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';

const mockPush = jest.fn();
let mockPath = '/admin/dashboard';
jest.mock('expo-router', () => ({ router: { push: (p: string) => mockPush(p) }, usePathname: () => mockPath }));
jest.mock('@/features/notifications/Bell', () => ({ Bell: () => null }));
jest.mock('./SideMenu', () => ({ SideMenu: () => null }));
jest.mock('@/features/profile/ProfilePhoto', () => ({ ProfilePhoto: () => null }));
let mockMembership: Record<string, unknown> | null = null;
let mockUser: { name: string; mobile?: string | null; photoUrl?: string | null } = { name: '' };
jest.mock('@/stores/session', () => {
  const state = () => ({ me: { user: mockUser } });
  const useSession = Object.assign((sel: (s: ReturnType<typeof state>) => unknown) => sel(state()), { getState: state });
  return { useSession, useActiveMembership: () => mockMembership };
});

// eslint-disable-next-line import/first
import { TeamBar } from './TeamBar';

const ac50 = (role: 'admin' | 'volunteer', look: Record<string, unknown> = {}) => ({
  id: 'm1', role, partyName: 'Indian National Congress', acNo: 50, acName: 'Kharar', features: { voice: true, langSwitch: true },
  look: { appName: null, logoUrl: null, colour: null, candidateName: 'Brinder Singh Dhillon', candidatePhotoUrl: null, ballotNo: null, ...look },
});

afterEach(async () => { await cleanup(); });

describe('header', () => {
  it('TC-CF-10 volunteer sees the candidate, admin sees own name; party small', async () => {
    mockMembership = ac50('volunteer');
    mockUser = { name: 'Ramesh Kumar' };
    const v = await render(<TeamBar say="hello" />);
    expect(screen.getByLabelText(/^Brinder Singh Dhillon, Indian National Congress/)).toBeTruthy();
    await v.unmount();
    mockMembership = ac50('admin', { candidateName: null });
    mockUser = { name: 'Suresh Kumar' };
    await render(<TeamBar />);
    expect(screen.getByLabelText(/^Suresh Kumar, Indian National Congress/)).toBeTruthy();
  });

  it('TC-PS-1 no speaker and no language pill, even with voice and language switches on', async () => {
    mockMembership = ac50('volunteer');
    await render(<TeamBar say="hello" />);
    expect(screen.queryByLabelText('Listen')).toBeNull();
    expect(screen.queryByText('EN')).toBeNull();
    expect(screen.queryByText('ਪੰ')).toBeNull();
  });

  it('TC-PS-2 tapping the person opens Profile (admin → /admin/profile, volunteer → /me); not when already there', async () => {
    mockMembership = ac50('admin');
    mockUser = { name: 'Brinder Singh Dhillon' };
    mockPath = '/admin/dashboard';
    const a = await render(<TeamBar />);
    await fireEvent.press(screen.getByTestId('header-person'));
    expect(mockPush).toHaveBeenLastCalledWith('/admin/profile');
    await a.unmount();
    mockMembership = ac50('volunteer');
    mockPath = '/home';
    const v = await render(<TeamBar />);
    await fireEvent.press(screen.getByTestId('header-person'));
    expect(mockPush).toHaveBeenLastCalledWith('/me');
    await v.unmount();
    mockPush.mockClear();
    mockPath = '/me';
    await render(<TeamBar />);
    await fireEvent.press(screen.getByTestId('header-person'));
    expect(mockPush).not.toHaveBeenCalled();
  });
});
