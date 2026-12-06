/** TC-CF-7..10 (docs/test-cases/candidate-first.md): Settings / Me card and header show the person first, party once. */
import { render, screen } from '@testing-library/react-native';

jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn() }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/features/notifications/Bell', () => ({ Bell: () => null }));
jest.mock('./SideMenu', () => ({ SideMenu: () => null }));
let mockMembership: Record<string, unknown> | null = null;
let mockUser: { name: string; mobile?: string | null } = { name: '' };
jest.mock('@/stores/session', () => {
  const state = () => ({ me: { user: mockUser } });
  const useSession = Object.assign((sel: (s: ReturnType<typeof state>) => unknown) => sel(state()), { getState: state });
  return { useSession, useActiveMembership: () => mockMembership };
});

// eslint-disable-next-line import/first
import { BrandCard } from './Brand';
// eslint-disable-next-line import/first
import { TeamBar } from './TeamBar';

const ac50 = (role: 'admin' | 'volunteer', look: Record<string, unknown> = {}) => ({
  id: 'm1', role, partyName: 'Indian National Congress', acNo: 50, acName: 'Kharar', features: {},
  look: { appName: null, logoUrl: null, colour: null, candidateName: 'Brinder Singh Dhillon', candidatePhotoUrl: null, ballotNo: null, ...look },
});
const count = (re: RegExp) => screen.queryAllByText(re).length;

describe('candidate first', () => {
  it('TC-CF-7 admin Settings card: own name big, "Admin · party", assembly; party once; no separate person row', async () => {
    mockMembership = ac50('admin');
    mockUser = { name: 'Brinder Singh Dhillon', mobile: null };
    await render(<BrandCard roleLabel="Admin" />);
    expect(screen.getAllByText('Brinder Singh Dhillon')).toHaveLength(1);
    expect(screen.getByText('Admin · Indian National Congress')).toBeTruthy();
    expect(screen.getByText('AC 50 · Kharar')).toBeTruthy();
    expect(count(/Indian National Congress/)).toBe(1);
  });

  it('TC-CF-8 volunteer Me card: candidate big, party once, assembly, own row', async () => {
    mockMembership = ac50('volunteer');
    mockUser = { name: 'Ramesh Kumar', mobile: '9800000012' };
    await render(<BrandCard roleLabel="Volunteer" />);
    expect(screen.getByText('Brinder Singh Dhillon')).toBeTruthy();
    expect(screen.getByText('Indian National Congress')).toBeTruthy();
    expect(count(/Indian National Congress/)).toBe(1);
    expect(screen.getByText('AC 50 · Kharar')).toBeTruthy();
    expect(screen.getByText('Ramesh Kumar')).toBeTruthy();
    expect(screen.getByText('+91 9800000012 · Volunteer')).toBeTruthy();
  });

  it('TC-CF-9 ballot number goes with the party', async () => {
    mockMembership = ac50('volunteer', { ballotNo: 3 });
    mockUser = { name: 'Ramesh Kumar' };
    await render(<BrandCard roleLabel="Volunteer" />);
    expect(screen.getByText('Indian National Congress · Ballot number 3')).toBeTruthy();
  });

  it('TC-CF-10 header: volunteer sees the candidate, admin sees own name; party small', async () => {
    mockMembership = ac50('volunteer');
    mockUser = { name: 'Ramesh Kumar' };
    const v = await render(<TeamBar />);
    expect(screen.getByLabelText('Brinder Singh Dhillon, Indian National Congress')).toBeTruthy();
    v.unmount();
    mockMembership = ac50('admin', { candidateName: null });
    mockUser = { name: 'Suresh Kumar' };
    await render(<TeamBar />);
    expect(screen.getByLabelText('Suresh Kumar, Indian National Congress')).toBeTruthy();
    expect(screen.getByText('Suresh Kumar')).toBeTruthy();
  });
});
