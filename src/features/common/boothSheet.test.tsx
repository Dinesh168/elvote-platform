/** TC-AB-21 (docs/test-cases/admin-booths.md, AB18): the booth chooser lists only booths held now and checks first. */
import { cleanup, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const mockRefresh = jest.fn(async (_o?: { force?: boolean }) => null);
jest.mock('@/features/session/boothRefresh', () => ({ refreshBooths: (o?: { force?: boolean }) => mockRefresh(o) }));
jest.mock('@/features/data', () => ({
  useBooths: () => ({ data: [1, 2, 3].map((no) => ({ no, name: `School ${no}` })) }),
  useBoothText: () => ({ boothText: (_n: number, f = '') => f, boothLabel: (n: number) => String(n) }),
}));

// eslint-disable-next-line import/first
import { BoothSheet } from './BoothSheet';
// eslint-disable-next-line import/first
import { useSession } from '@/stores/session';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
afterEach(async () => { await cleanup(); mockRefresh.mockClear(); });

it('TC-AB-21 the chooser lists only booths held now and asks for a fresh check when opened', async () => {
  useSession.setState({
    mode: 'volunteer', membershipId: 'mV',
    me: { user: { id: 'uV', name: 'Vol', mobile: '9811100095' }, memberships: [{ id: 'mV', role: 'volunteer', status: 'approved', partyName: 'INC', stateCode: 'PB', acNo: 151, acName: 'Kharar', booths: [3] }] } as never,
  });
  await render(<SafeAreaProvider initialMetrics={METRICS}><BoothSheet visible onClose={jest.fn()} /></SafeAreaProvider>);
  expect(screen.queryByText(/School 1/)).toBeNull();
  expect(screen.queryByText(/School 2/)).toBeNull();
  expect(screen.getByText(/School 3/)).toBeTruthy();
  expect(mockRefresh).toHaveBeenCalledWith({ force: true });
});
