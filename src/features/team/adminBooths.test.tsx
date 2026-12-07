/** TC-AB-17 … TC-AB-19, TC-AB-25, TC-AB-26 (docs/test-cases/admin-booths.md): the admin's booth sheet and the Booths button. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render as rtlRender, screen, waitFor, within } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import en from '@/i18n/en.json';
import hi from '@/i18n/hi.json';
import pa from '@/i18n/pa.json';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => false },
  useLocalSearchParams: () => ({}), usePathname: () => '/admin/team', Link: () => null, useFocusEffect: () => undefined,
}));

// TC-AB-25: the wide web table is switched on per test; everything else keeps the real layout.
let mockWide = false;
jest.mock('@/design/layout', () => ({ ...jest.requireActual('@/design/layout'), useWide: () => mockWide }));

// The real summary draws an animated chart whose timer outlives the test; TC-AB-25 only needs to see it open.
jest.mock('@/features/team/VolunteerSummary', () => ({
  VolunteerSummarySheet: ({ person }: { person: { name: string } }) => {
    const { Text } = jest.requireActual('react-native');
    return <Text>{`summary of ${person.name}`}</Text>;
  },
}));

const MAP = [31, 32, 33, 97].map((no) => ({ no, name: `Booth school ${no}`, zone: null, lat: null, lng: null, total: 0, met: 0, our: 0, target: 0, opp: 0, strength: 'M', pct: 0, workers: 0, contact: null, result: null }));
const person = (membershipId: string, name: string, booths: number[], role: 'admin' | 'volunteer' = 'volunteer') => ({
  membershipId, userId: `u-${membershipId}`, name, mobile: '7888600000', epic: null, role, status: 'approved', requestedAt: '2026-12-01T00:00:00Z', rejectReason: null,
  booths, contactedToday: 0, contactedTotal: 0, lastSyncAt: null, unsent: 0, paused: false, pausedBy: null,
});
const TEAM = [person('m-suraj', 'Suraj', [31, 32, 33]), person('m-asha', 'Asha', [97]), person('m-ravi', 'Ravi', [97]), person('m-admin', 'Boss', [], 'admin')];
const INFO = { booths: [31, 32, 33], unsent: 4, lastSyncAt: new Date(Date.now() - 2 * 3600_000).toISOString(), tasks: [{ id: 't1', name: 'Door to door', parts: [33] }, { id: 't2', name: 'Whole AC', parts: null }] };
const mockApi: Record<string, jest.Mock> = {
  team: jest.fn(async () => TEAM),
  map: jest.fn(async () => MAP),
  boothInfo: jest.fn(async () => INFO),
  setBooths: jest.fn(async () => ({ booths: [31, 32, 97], added: [97], removed: [33] })),
};
jest.mock('@/api/adminApi', () => {
  const handler = { get: (_: unknown, k: string) => mockApi[k] ?? (async () => (k.endsWith('s') ? [] : {})) };
  return { platformApi: new Proxy({}, handler), authApi: new Proxy({}, handler), adminApi: new Proxy({}, handler) };
});

// eslint-disable-next-line import/first
import { AdminBoothSheet } from './AdminBoothSheet';
// eslint-disable-next-line import/first
import Team from '@/app/admin/team';
// eslint-disable-next-line import/first
import { useSession } from '@/stores/session';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
let qc: QueryClient | null = null;
const render = (ui: ReactElement) => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return rtlRender(<SafeAreaProvider initialMetrics={METRICS}><QueryClientProvider client={qc}>{ui}</QueryClientProvider></SafeAreaProvider>);
};
const asAdmin = (features: Record<string, boolean> = {}) => useSession.setState({
  mode: 'admin', membershipId: 'mA',
  me: { user: { id: 'uA', name: 'Boss', mobile: '9000000002' }, memberships: [{ id: 'mA', role: 'admin', status: 'approved', partyName: 'INC', stateCode: 'PB', acNo: 151, acName: 'Kharar', booths: [], features }] } as never,
});
afterEach(async () => { mockWide = false; await cleanup(); qc?.clear(); Object.values(mockApi).forEach((f) => f.mockClear()); });

describe('admin booths (app)', () => {
  it('TC-AB-17 the refused-change text says the booth is no longer yours and to show the admin (AB4)', () => {
    expect(en.sync.reason.booth_forbidden).toMatch(/no longer yours.*admin/);
    expect(hi.sync.reason.booth_forbidden).toContain('एडमिन');
    expect(pa.sync.reason.booth_forbidden).toContain('ਐਡਮਿਨ');
    for (const l of [en, hi, pa]) expect(Object.keys(l.ab).sort()).toEqual(Object.keys(en.ab).sort());
  });

  it('TC-AB-18 sheet: summary, unsent warning, crowded booth, tasks lost, Save sends `before` (AB3, AB9, AB12, AB16)', async () => {
    const onClose = jest.fn();
    await render(<AdminBoothSheet mid="mA" person={TEAM[0]} team={TEAM} onClose={onClose} />);
    await waitFor(() => expect(screen.getByTestId('booth-select-box')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('booth-select-box'));
    await waitFor(() => expect(screen.getByTestId('booth-row-97')).toBeTruthy());
    expect(screen.getByText('also: Asha, Ravi')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('booth-row-97'));
    await fireEvent.press(screen.getByTestId('booth-row-33'));
    expect(screen.getByTestId('booth-summary').props.children).toBe('Add: 97 · Remove: 33');
    expect(screen.getByTestId('booth-crowded').props.children).toBe('Booth 97 will have 3 volunteers');
    expect(screen.getByTestId('booth-tasks-lost').props.children).toBe('This takes 1 open task away from Suraj: Door to door');
    expect(screen.getByTestId('booth-unsent-warning')).toBeTruthy();
    await fireEvent.press(screen.getByText('Remove anyway and save'));
    await waitFor(() => expect(mockApi.setBooths).toHaveBeenCalledWith('mA', 'm-suraj', [31, 32, 97], [31, 32, 33]));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('TC-AB-18b an empty list cannot be saved (AB7)', async () => {
    await render(<AdminBoothSheet mid="mA" person={TEAM[0]} team={TEAM} onClose={jest.fn()} />);
    await waitFor(() => expect(screen.getByTestId('booth-select-box')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('booth-select-box'));
    await waitFor(() => expect(screen.getByTestId('booth-row-31')).toBeTruthy());
    for (const no of [31, 32, 33]) await fireEvent.press(screen.getByTestId(`booth-row-${no}`));
    expect(screen.getByText(en.sab.atLeastOne)).toBeTruthy();
    await fireEvent.press(screen.getByText(en.sab.removeAnyway)); // unsent changes → the danger label, still disabled
    expect(mockApi.setBooths).not.toHaveBeenCalled();
  });

  it('TC-AB-19 Team page: Booths button for approved volunteers only, hidden when the switch is off (AB15, D4)', async () => {
    asAdmin();
    await render(<Team />);
    await fireEvent.press((await screen.findAllByText(en.admin.approved))[0]);
    await waitFor(() => expect(screen.getByLabelText('Booths Suraj')).toBeTruthy());
    expect(screen.queryByLabelText('Booths Boss')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Booths Suraj'));
    await waitFor(() => expect(mockApi.boothInfo).toHaveBeenCalledWith('mA', 'm-suraj'));
    await cleanup();
    qc?.clear();
    asAdmin({ editBooths: false });
    await render(<Team />);
    await fireEvent.press((await screen.findAllByText(en.admin.approved))[0]);
    await waitFor(() => expect(screen.getByText('Suraj')).toBeTruthy());
    expect(screen.queryByLabelText('Booths Suraj')).toBeNull();
  });

  it('TC-AB-25 Team row: buttons in a bar under the text, outside the row tap; wide table puts Booths in the Booth column (AB19)', async () => {
    asAdmin();
    await render(<Team />);
    await fireEvent.press((await screen.findAllByText(en.admin.approved))[0]);
    const bar = await screen.findByTestId('team-actions-m-suraj');
    for (const l of ['Call Suraj', 'Booths Suraj', 'Disable Suraj']) expect(within(bar).getByLabelText(l)).toBeTruthy();
    const row = screen.getByLabelText(/^Suraj, /);
    expect(within(row).queryByLabelText('Booths Suraj')).toBeNull();
    expect(within(row).queryByLabelText('Call Suraj')).toBeNull();
    const boss = screen.getByTestId('team-actions-m-admin');
    expect(within(boss).getByLabelText('Call Boss')).toBeTruthy();
    expect(within(boss).queryByLabelText(/^(Booths|Disable) Boss$/)).toBeNull();
    await fireEvent.press(screen.getByText('Suraj'));
    await waitFor(() => expect(screen.getByText('summary of Suraj')).toBeTruthy());
    await cleanup();
    qc?.clear();
    mockWide = true;
    await render(<Team />);
    await fireEvent.press((await screen.findAllByText(en.admin.approved))[0]);
    const cell = await screen.findByTestId('team-booth-m-suraj');
    expect(within(cell).getByText('31, 32, 33')).toBeTruthy();
    expect(within(cell).getByLabelText('Booths Suraj')).toBeTruthy();
    const access = screen.getByTestId('team-access-m-suraj');
    expect(within(access).getByLabelText('Disable Suraj')).toBeTruthy();
    expect(within(access).queryByLabelText('Booths Suraj')).toBeNull();
  });

  it('TC-AB-26 sheet: Save bar outside the scroll area, Done above the rows, no caption; Save from the bar saves (AB20)', async () => {
    await render(<AdminBoothSheet mid="mA" person={TEAM[0]} team={TEAM} onClose={jest.fn()} />);
    await waitFor(() => expect(screen.getByTestId('booth-select-box')).toBeTruthy());
    const bar = screen.getByTestId('booth-save-bar');
    expect(within(screen.getByTestId('sheet-scroll')).queryByTestId('booth-save-bar')).toBeNull();
    expect(within(bar).getByText(en.sab.save)).toBeTruthy();
    expect(within(bar).getByTestId('booth-summary')).toBeTruthy();
    expect(screen.queryByText(en.sab.label)).toBeNull();
    await fireEvent.press(screen.getByTestId('booth-select-box'));
    await waitFor(() => expect(screen.getByTestId('booth-row-97')).toBeTruthy());
    const head = screen.getByTestId('booth-panel-head');
    expect(within(head).getByTestId('booth-done')).toBeTruthy();
    expect(within(head).queryByTestId('booth-row-97')).toBeNull();
    await fireEvent.press(screen.getByTestId('booth-row-97'));
    await fireEvent.press(within(screen.getByTestId('booth-save-bar')).getByText(en.sab.save));
    await waitFor(() => expect(mockApi.setBooths).toHaveBeenCalledWith('mA', 'm-suraj', [31, 32, 33, 97], [31, 32, 33]));
  });
});
