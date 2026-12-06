/** Regression 2026-12-03: on a phone the team bar replaced the top bar and hid "+ Schedule" (admin calendar). */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() }, useLocalSearchParams: () => ({}), usePathname: () => '/admin/calendar' }));
jest.mock('@/stores/session', () => {
  const m = { id: 'm1', role: 'admin', partyName: 'JVP', acNo: 50, acName: 'Rupnagar', features: {} };
  const state = { me: { user: { name: 'Amit' }, memberships: [m] }, activeId: 'm1' };
  const useSession = Object.assign((sel: (s: typeof state) => unknown) => sel(state), { getState: () => state });
  return { useSession, useActiveMembership: () => m };
});
jest.mock('@/api/eventsApi', () => ({ eventsApi: { list: jest.fn(async () => ({ events: [] })) } }));

// eslint-disable-next-line import/first
import { CalendarView } from './CalendarView';

const wrap = (ui: ReactElement) => (
  <SafeAreaProvider initialMetrics={METRICS}><QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider></SafeAreaProvider>
);

it('admin calendar on a phone shows + Schedule', async () => {
  await render(wrap(<CalendarView who="admin" />));
  expect(screen.getAllByText(/Schedule/).length).toBeGreaterThan(0);
  expect(screen.getByRole('button', { name: /\+ Schedule/ })).toBeTruthy();
});
