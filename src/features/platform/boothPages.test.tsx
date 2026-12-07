/** TC-SB-10 (page), TC-SB-13, TC-SB-14 (docs/test-cases/super-admin-booths.md): the picker on the super-admin pages. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render as rtlRender, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => false },
  useLocalSearchParams: () => ({ id: 'pa1' }), usePathname: () => '/platform', Link: () => null,
}));
jest.mock('@/features/auth/firebaseAuth', () => ({ firebaseOn: () => true }));

const BOOTHS = [31, 32, 33, 97].map((no) => ({ no, name: `Booth school ${no}`, locality: 'Kharar', area: null, lat: null, lng: null, source: null }));
const PEOPLE = [
  { membershipId: 'm-suraj', userId: 'u1', name: 'Suraj', mobile: '7888600000', email: null, role: 'volunteer', status: 'approved', booths: [31, 32, 33], unsent: 0, lastSyncAt: null },
  { membershipId: 'm-ramesh', userId: 'u2', name: 'Ramesh', mobile: null, email: 'r@x.com', role: 'volunteer', status: 'approved', booths: [97], unsent: null, lastSyncAt: null },
];
const USER = { id: 'u1', name: 'Suraj', mobile: '7888600000', email: null, status: 'active', blockedReason: null, isSuperAdmin: false,
  memberships: [{ id: 'm-suraj', role: 'volunteer', status: 'approved', partyName: 'INC', stateCode: 'PB', acNo: 151, acName: 'Kharar', partyAcId: 'pa1', booths: [31, 32, 33] }] };
const mockApi: Record<string, jest.Mock> = {
  overview: jest.fn(async () => ({ states: [], partyAcs: [{ id: 'pa1', partyId: 'p1', partyName: 'INC', stateCode: 'PB', acNo: 151, acName: 'Kharar', maxZones: 10, zoneCount: 0, status: 'active', admins: 1, volunteers: 2, pending: 0, voters: 0, met: 0, voted: 0 }] })),
  members: jest.fn(async () => PEOPLE),
  booths: jest.fn(async () => ({ items: BOOTHS, total: 4, missing: 0 })),
  addVolunteer: jest.fn(async () => ({ ok: true })),
  setMemberBooths: jest.fn(async () => ({ ok: true })),
  updateMembership: jest.fn(async () => ({ ok: true })),
  users: jest.fn(async () => ({ items: [USER], total: 1 })),
  adminAccess: jest.fn(async () => ({ states: [], assemblies: [] })),
};
jest.mock('@/api/adminApi', () => {
  const handler = { get: (_: unknown, k: string) => mockApi[k] ?? (async () => (k.endsWith('s') ? [] : {})) };
  return { platformApi: new Proxy({}, handler), authApi: new Proxy({}, handler), adminApi: new Proxy({}, handler) };
});

// eslint-disable-next-line import/first
import PartyAc from '@/app/platform/party-ac/[id]';
// eslint-disable-next-line import/first
import Users from '@/app/platform/users';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
let qc: QueryClient | null = null;
const render = (ui: ReactElement) => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return rtlRender(<SafeAreaProvider initialMetrics={METRICS}><QueryClientProvider client={qc}>{ui}</QueryClientProvider></SafeAreaProvider>);
};
afterEach(async () => { await cleanup(); qc?.clear(); Object.values(mockApi).forEach((f) => f.mockClear()); });

describe('super-admin pages', () => {
  it('TC-SB-13 Add a person (volunteer) picks booths from the list', async () => {
    await render(<PartyAc />);
    await waitFor(() => expect(screen.getByTestId('add-booths-box')).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText('Name'), 'New Person');
    await fireEvent.changeText(screen.getByLabelText('Email'), 'new@x.com');
    await fireEvent.press(screen.getByTestId('add-booths-box'));
    await waitFor(() => expect(screen.getByTestId('booth-row-97')).toBeTruthy());
    expect(screen.getByText('also: Ramesh')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('booth-row-32'));
    await fireEvent.press(screen.getByTestId('booth-row-97'));
    await fireEvent.press(screen.getByText('Add volunteer'));
    expect(mockApi.addVolunteer).toHaveBeenCalledWith({ email: 'new@x.com' }, 'New Person', 'pa1', [32, 97]);
  });

  it('TC-SB-10 Team page: volunteer → Booths → tick / untick → Save', async () => {
    await render(<PartyAc />);
    await waitFor(() => expect(screen.getByLabelText('Booths Suraj')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Booths Suraj'));
    await fireEvent.press(screen.getByTestId('booth-select-box'));
    await waitFor(() => expect(screen.getByTestId('booth-row-97')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('booth-row-97'));
    await fireEvent.press(screen.getByTestId('booth-row-33'));
    expect(screen.getByTestId('booth-summary').props.children).toBe('Add: 97 · Remove: 33');
    await fireEvent.press(screen.getByText('Save booths'));
    expect(mockApi.setMemberBooths).toHaveBeenCalledWith('pa1', 'm-suraj', [31, 32, 97], [31, 32, 33]); // spec admin-booths AB16: + the list it started from
  });

  it('TC-SB-14 Users page: needs a reason, then saves the picked booths with it', async () => {
    await render(<Users />);
    await waitFor(() => expect(screen.getAllByText('Suraj').length).toBeGreaterThan(0));
    await fireEvent.press(screen.getAllByText('Suraj')[0]);
    await waitFor(() => expect(screen.getByTestId('booth-select-box')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('booth-select-box'));
    await waitFor(() => expect(screen.getByTestId('booth-row-97')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('booth-row-97'));
    await fireEvent.press(screen.getByText('Save booths'));
    expect(mockApi.updateMembership).not.toHaveBeenCalled(); // no reason yet
    await fireEvent.changeText(screen.getByLabelText('Reason (needed for every change)'), 'owner asked');
    await fireEvent.press(screen.getByText('Save booths'));
    expect(mockApi.updateMembership).toHaveBeenCalledWith('m-suraj', { reason: 'owner asked', booths: [31, 32, 33, 97], before: [31, 32, 33] }); // AB16
  });
});
