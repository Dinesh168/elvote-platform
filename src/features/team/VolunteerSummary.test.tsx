/** TC-VS-11..14 (docs/test-cases/volunteer-summary.md). */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Linking } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { VolunteerSummary } from '@/api/adminApi';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() }, useLocalSearchParams: () => ({}) }));
jest.mock('@/stores/session', () => {
  const m = { id: 'm1', role: 'admin', partyName: 'JVP', acNo: 50, acName: 'Rupnagar', features: {} };
  const state = { me: { user: { name: 'Amit' }, memberships: [m] }, activeId: 'm1' };
  const useSession = Object.assign((sel: (s: typeof state) => unknown) => sel(state), { getState: () => state });
  return { useSession, useActiveMembership: () => m };
});

const base: VolunteerSummary = {
  membershipId: 'v1', name: 'Ramesh Kumar', mobile: '9876543210', role: 'volunteer', booths: [45], paused: false,
  joinedAt: '2026-11-01T05:00:00.000Z', lastSyncAt: null, unsent: 0, lastMessagedAt: null, range: '7d',
  work: { voters: 120, houses: 40, our: 50, target: 30, opp: 10, phones: 12, moved: 2, died: 1, notFound: 0, needsHelp: 3, lastActiveAt: new Date().toISOString() },
  daily: Array.from({ length: 14 }, (_, i) => ({ day: `2026-11-${String(22 + i > 30 ? 22 + i - 30 : 22 + i).padStart(2, '0')}`, voters: i })),
  boothCoverage: [{ no: 45, met: 120, total: 1100 }],
  tasks: { on: true, items: [{ id: 'd1', name: 'Women', startsOn: '2026-12-01', endsOn: '2026-12-10', status: 'ongoing', daysLeft: 5, target: 300, done: 120, pct: 40 }], target: 300, done: 120, pct: 40 },
  issues: { open: 1, inProgress: 0, resolved: 2 },
  rank: { position: 3, of: 25 },
  pollDay: null,
};
const mockGet = jest.fn(async (_mid: string, _ms: string, range: string) => ({ ...base, range }));
jest.mock('@/api/adminApi', () => ({ adminApi: { volunteerSummary: (...a: [string, string, string]) => mockGet(...a) } }));

// eslint-disable-next-line import/first
import { VolunteerSummarySheet } from './VolunteerSummary';

const wrap = (ui: ReactElement) => (
  <SafeAreaProvider initialMetrics={METRICS}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider></SafeAreaProvider>
);
const person = { membershipId: 'v1', name: 'Ramesh Kumar', mobile: '9876543210' };

beforeEach(() => mockGet.mockClear());

it('TC-VS-11 shows the name, a Call button and voters met', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockImplementation(async () => undefined);
  await render(wrap(<VolunteerSummarySheet person={person} onClose={() => undefined} />));
  await waitFor(() => expect(screen.getByText('120')).toBeTruthy());
  expect(screen.getAllByText('Ramesh Kumar').length).toBeGreaterThan(0);
  expect(screen.getByText(/Voters met/)).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: /Call Ramesh Kumar/ }));
  expect(open).toHaveBeenCalledWith('tel:9876543210');
  expect(mockGet).toHaveBeenCalledWith('m1', 'v1', '7d');
});

it('TC-VS-12 no Call button without a mobile', async () => {
  mockGet.mockImplementationOnce(async (_m, _s, range) => ({ ...base, mobile: '', range }));
  await render(wrap(<VolunteerSummarySheet person={{ ...person, mobile: '' }} onClose={() => undefined} />));
  await waitFor(() => expect(screen.getByText('120')).toBeTruthy());
  expect(screen.queryByRole('button', { name: /Call Ramesh Kumar/ })).toBeNull();
});

it('TC-VS-13 Today asks the server for today', async () => {
  await render(wrap(<VolunteerSummarySheet person={person} onClose={() => undefined} />));
  await waitFor(() => expect(screen.getByText('120')).toBeTruthy());
  fireEvent.press(screen.getByText('Today'));
  await waitFor(() => expect(mockGet).toHaveBeenCalledWith('m1', 'v1', 'today'));
});

it('TC-VS-14 says when there is no work in the period', async () => {
  const zero = { voters: 0, houses: 0, our: 0, target: 0, opp: 0, phones: 0, moved: 0, died: 0, notFound: 0, needsHelp: 0, lastActiveAt: null };
  mockGet.mockImplementationOnce(async (_m, _s, range) => ({ ...base, work: zero, range }));
  await render(wrap(<VolunteerSummarySheet person={person} onClose={() => undefined} />));
  await waitFor(() => expect(screen.getByText('No work yet in this period')).toBeTruthy());
});
