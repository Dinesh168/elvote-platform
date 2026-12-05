/** TC-MT-24 tips once; TC-MT-28 side menu shows only the role's pages (docs/test-cases/map-trend.md). */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const wrap = (ui: ReactElement) => <SafeAreaProvider initialMetrics={METRICS}><QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider></SafeAreaProvider>;

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (p: string) => mockPush(p) } }));
let mockBooths: { block?: string | null; area?: string | null }[] = [];
jest.mock('@/api/adminApi', () => ({ adminApi: { boothStats: jest.fn(async () => ({ booths: mockBooths, days: [] })) } }));
let mockMembership: { id?: string; role: 'admin' | 'volunteer'; partyName: string; features: Record<string, boolean>; look?: { appName?: string } } | null = null;
jest.mock('@/stores/session', () => {
  const state = { me: { user: { name: 'Suresh Kumar' } } };
  const useSession = Object.assign((sel: (s: typeof state) => unknown) => sel(state), { getState: () => state });
  return { useSession, useActiveMembership: () => mockMembership };
});

// eslint-disable-next-line import/first
import { usePrefs } from '@/stores/prefs';
// eslint-disable-next-line import/first
import { Tips } from '@/features/home/Tips';
// eslint-disable-next-line import/first
import { SideMenu } from './SideMenu';

describe('side menu', () => {
  it('TC-MT-28 volunteer sees only volunteer pages; a page opens on tap', async () => {
    mockMembership = { role: 'volunteer', partyName: 'JVP', features: { poll: true, tasks: true, surnames: true } };
    const onClose = jest.fn();
    await render(wrap(<SideMenu open onClose={onClose} />));
    expect(screen.getByLabelText('Voters')).toBeTruthy();
    expect(screen.queryByLabelText('Win plan')).toBeNull();
    expect(screen.queryByLabelText('Trend')).toBeNull();
    expect(screen.queryByLabelText('Meetings & Events')).toBeNull(); // TC-VM-2: no meetings for volunteers
    await fireEvent.press(screen.getByLabelText('Voters'));
    expect(onClose).toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith('/voters');
  });

  it('TC-MT-28b admin sees win and analysis pages; switched-off features are hidden', async () => {
    mockMembership = { role: 'admin', partyName: 'JVP', features: { tasks: false } };
    await render(wrap(<SideMenu open onClose={jest.fn()} />));
    expect(screen.getByLabelText('Win plan')).toBeTruthy();
    expect(screen.getByLabelText('Trend')).toBeTruthy();
    expect(screen.queryByLabelText('Voters')).toBeNull();
    expect(screen.queryByLabelText('Tasks')).toBeNull();
  });

  it('TC-AF-U4 / TC-DM-8 admin menu: no Quiet volunteers / Map / Zone setup / Team QR / Banner rows; Search voter, Zones · areas · booths, Settings, Sign out', async () => {
    mockMembership = { role: 'admin', partyName: 'JVP', features: {} };
    await render(wrap(<SideMenu open onClose={jest.fn()} />));
    expect(screen.queryByLabelText('Quiet volunteers')).toBeNull();
    expect(screen.queryByLabelText('Map')).toBeNull();
    expect(screen.getByLabelText('Search voter')).toBeTruthy();
    expect(screen.getByLabelText('Zones')).toBeTruthy();
    expect(screen.getByLabelText('Booths')).toBeTruthy();
    expect(screen.queryByLabelText('Blocks')).toBeNull(); // TC-NP-2: no block data → no Blocks item
    // spec dash-menu-text S1 (owner 2026-12-05): Zone setup, Team QR and Banner live in Settings only (TC-DM-8).
    expect(screen.queryByLabelText('Zone setup')).toBeNull();
    expect(screen.queryByLabelText('Team QR code')).toBeNull();
    expect(screen.getByLabelText('Vote trace')).toBeTruthy();
    expect(screen.queryByLabelText('Home banner')).toBeNull();
    expect(screen.getByLabelText('Settings')).toBeTruthy();
    expect(screen.getByLabelText('Needs you today')).toBeTruthy(); // TC-MD-5: moved here from the dashboard
    expect(screen.getByLabelText('Sign out')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Search voter'));
    expect(mockPush).toHaveBeenCalledWith('/admin/search');
    await fireEvent.press(screen.getByLabelText(/My profile/));
    expect(mockPush).toHaveBeenCalledWith('/admin/profile');
  });
});

describe('places items (spec nav-places P2)', () => {
  it('TC-NP-1 Blocks / Areas appear with data; each opens the same page with its kind', async () => {
    mockMembership = { id: 'm1', role: 'admin', partyName: 'JVP', features: {} };
    mockBooths = [{ block: 'Ghanoli', area: 'Nuhon' }];
    await render(wrap(<SideMenu open onClose={jest.fn()} />));
    await fireEvent.press(await screen.findByLabelText('Blocks'));
    expect(mockPush).toHaveBeenCalledWith('/admin/booths-all?by=block');
    await fireEvent.press(screen.getByLabelText('Areas'));
    expect(mockPush).toHaveBeenCalledWith('/admin/booths-all?by=area');
    await fireEvent.press(screen.getByLabelText('Zones'));
    expect(mockPush).toHaveBeenCalledWith('/admin/booths-all?by=zone');
    mockBooths = [];
  });
});

describe('picture tips', () => {
  it('TC-MT-24 shows once; Skip hides it for good', async () => {
    await act(() => usePrefs.setState({ hydrated: true, tipsSeen: false }));
    const { unmount } = await render(wrap(<Tips />));
    expect(screen.getByText('Tap a person to mark')).toBeTruthy();
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Tap one colour')).toBeTruthy();
    await fireEvent.press(screen.getByText('Skip'));
    expect(usePrefs.getState().tipsSeen).toBe(true);
    await unmount();
    await render(wrap(<Tips />));
    expect(screen.queryByText('Tap a person to mark')).toBeNull();
  });
});
