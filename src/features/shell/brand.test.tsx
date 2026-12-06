/** TC-CF-10, TC-PS-1, TC-PS-2, TC-LP-12…14 (docs/test-cases/candidate-first.md, profile-settings.md): the header. */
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

  it('TC-PS-2 / TC-LP-14 admin taps the person → /admin/profile; not when already there', async () => {
    mockMembership = ac50('admin');
    mockUser = { name: 'Brinder Singh Dhillon' };
    mockPath = '/admin/dashboard';
    const a = await render(<TeamBar />);
    await fireEvent.press(screen.getByTestId('header-person'));
    expect(mockPush).toHaveBeenLastCalledWith('/admin/profile');
    await a.unmount();
    mockPush.mockClear();
    mockPath = '/admin/profile';
    await render(<TeamBar />);
    await fireEvent.press(screen.getByTestId('header-person'));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('TC-LP-12 volunteer taps the person → leader card (name, party, ballot, slogan), no navigation', async () => {
    mockMembership = ac50('volunteer', { ballotNo: 3, slogan: 'Kharar first', candidatePhotoUrl: '/files/c.jpg' });
    mockUser = { name: 'Ramesh Kumar' };
    mockPath = '/home';
    mockPush.mockClear();
    await render(<TeamBar />);
    expect(screen.queryByTestId('leader-card')).toBeNull();
    await fireEvent.press(screen.getByTestId('header-person'));
    expect(screen.getByTestId('leader-card')).toBeTruthy();
    expect(screen.getAllByText('Brinder Singh Dhillon').length).toBeGreaterThan(1);
    expect(screen.getByText('Ballot number 3')).toBeTruthy();
    expect(screen.getByText('Kharar first')).toBeTruthy();
    expect(screen.queryByText('Change photo')).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByTestId('leader-card')).toBeNull();
  });

  it('TC-LP-13 volunteer, team without a candidate → own Profile (/me)', async () => {
    mockMembership = ac50('volunteer', { candidateName: null });
    mockUser = { name: 'Ramesh Kumar' };
    mockPath = '/home';
    await render(<TeamBar />);
    await fireEvent.press(screen.getByTestId('header-person'));
    expect(mockPush).toHaveBeenLastCalledWith('/me');
    expect(screen.queryByTestId('leader-card')).toBeNull();
  });
});
