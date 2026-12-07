/** TC-SB-7 … TC-SB-12 (docs/test-cases/super-admin-booths.md), TC-AB-16 (admin-booths.md): the super-admin booth drop-down and editor. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render as rtlRender, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const BOOTHS = [
  { no: 31, name: 'Govt Primary School Badala', locality: 'Badala', area: null, lat: null, lng: null, source: null },
  { no: 32, name: 'Govt High School Badala', locality: 'Badala', area: null, lat: null, lng: null, source: null },
  { no: 33, name: 'Panchayat Ghar Chajju Majra', locality: 'Chajju Majra', area: null, lat: null, lng: null, source: null },
  { no: 97, name: 'Govt Senior Secondary School Kharar', locality: 'Kharar', area: 'Ward 3', lat: null, lng: null, source: null },
];
const mockBooths = jest.fn(async (_s: string, _a: number) => ({ items: BOOTHS, total: BOOTHS.length, missing: 0 }));
jest.mock('@/api/adminApi', () => ({ platformApi: { booths: (s: string, a: number) => mockBooths(s, a) } }));

// eslint-disable-next-line import/first
import { boothChanges, crowded, othersByBooth, tasksLost } from './boothPick';
// eslint-disable-next-line import/first
import { BoothEditor, BoothSelect } from './BoothSelect';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
let qc: QueryClient | null = null;
const render = (ui: ReactElement) => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return rtlRender(
    <SafeAreaProvider initialMetrics={METRICS}>
      <QueryClientProvider client={qc}>{ui}</QueryClientProvider>
    </SafeAreaProvider>,
  );
};
const checked = (no: number) => screen.getByTestId(`booth-row-${no}`).props.accessibilityState?.checked;

afterEach(async () => { await cleanup(); qc?.clear(); });

describe('booth logic', () => {
  it('boothChanges: add / remove / keep', () => {
    expect(boothChanges([31, 32, 33], [31, 32, 97])).toEqual({ add: [97], remove: [33], keep: [31, 32] });
    expect(boothChanges([31], [31])).toEqual({ add: [], remove: [], keep: [31] });
  });
  it('othersByBooth: other approved volunteers only, never the person himself', () => {
    const people = [
      { membershipId: 'a', name: 'Suraj', role: 'volunteer', status: 'approved', booths: [31, 97] },
      { membershipId: 'b', name: 'Ramesh', role: 'volunteer', status: 'approved', booths: [97] },
      { membershipId: 'c', name: 'Asked', role: 'volunteer', status: 'pending', booths: [97] },
      { membershipId: 'd', name: 'Admin', role: 'admin', status: 'approved', booths: [] },
    ];
    const m = othersByBooth(people as never, 'a');
    expect(m.get(97)).toEqual(['Ramesh']);
    expect(m.get(31)).toBeUndefined();
  });
});

describe('BoothSelect (SB1, SB5)', () => {
  it('TC-SB-7 open, find 97 by number and by name, tick it', async () => {
    const onChange = jest.fn();
    await render(<BoothSelect state="PB" acNo={50} value={[31]} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('booth-select-box'));
    await waitFor(() => expect(screen.getByTestId('booth-row-97')).toBeTruthy());
    expect(mockBooths).toHaveBeenCalledWith('PB', 50);
    await fireEvent.changeText(screen.getByLabelText('Search number, booth or village'), '97');
    expect(screen.getByTestId('booth-row-97')).toBeTruthy();
    expect(screen.queryByTestId('booth-row-31')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Search number, booth or village'), 'kharar');
    expect(screen.getByTestId('booth-row-97')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('booth-row-97'));
    expect(onChange).toHaveBeenLastCalledWith([31, 97]);
  });

  it('TC-SB-8 Selected filter; Select all shown', async () => {
    const onChange = jest.fn();
    await render(<BoothSelect state="PB" acNo={50} value={[32]} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('booth-select-box'));
    await waitFor(() => expect(screen.getByTestId('booth-row-97')).toBeTruthy());
    expect(checked(32)).toBe(true);
    expect(checked(97)).toBe(false);
    await fireEvent.press(screen.getByTestId('booth-filter-selected'));
    expect(screen.getByTestId('booth-row-32')).toBeTruthy();
    expect(screen.queryByTestId('booth-row-97')).toBeNull();
    await fireEvent.press(screen.getByTestId('booth-filter-all'));
    await fireEvent.press(screen.getByTestId('booth-select-all'));
    expect(onChange).toHaveBeenLastCalledWith([31, 32, 33, 97]);
  });

  it('TC-SB-9 shows who else has a booth', async () => {
    await render(<BoothSelect state="PB" acNo={50} value={[]} onChange={jest.fn()} others={new Map([[97, ['Ramesh', 'Suraj']]])} />);
    await fireEvent.press(screen.getByTestId('booth-select-box'));
    await waitFor(() => expect(screen.getByText('also: Ramesh, Suraj')).toBeTruthy());
  });
});

describe('BoothEditor (SB2, SB6)', () => {
  it('TC-SB-10 summary of changes; Save sends the new list', async () => {
    const onSave = jest.fn(async (_b: number[]) => undefined);
    await render(<BoothEditor state="PB" acNo={50} name="Suraj" current={[31, 32, 33]} onSave={onSave} />);
    await fireEvent.press(screen.getByTestId('booth-select-box'));
    await waitFor(() => expect(screen.getByTestId('booth-row-97')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('booth-row-97'));
    await fireEvent.press(screen.getByTestId('booth-row-33'));
    expect(screen.getByTestId('booth-summary').props.children).toBe('Add: 97 · Remove: 33');
    await fireEvent.press(screen.getByText('Save booths'));
    expect(onSave).toHaveBeenCalledWith([31, 32, 97]);
  });

  it('TC-SB-11 Save disabled with no change, with nothing ticked, or when blocked', async () => {
    const onSave = jest.fn(async () => undefined);
    const a = await render(<BoothEditor state="PB" acNo={50} name="Suraj" current={[31]} onSave={onSave} />);
    await fireEvent.press(screen.getByText('Save booths'));
    expect(onSave).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('booth-select-box'));
    await waitFor(() => expect(screen.getByTestId('booth-row-31')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('booth-row-31'));
    await fireEvent.press(screen.getByText('Save booths'));
    expect(onSave).not.toHaveBeenCalled();
    await a.unmount();
    await render(<BoothEditor state="PB" acNo={50} name="Suraj" current={[31]} blocked onSave={onSave} />);
    await fireEvent.press(screen.getByTestId('booth-select-box'));
    await waitFor(() => expect(screen.getByTestId('booth-row-97')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('booth-row-97'));
    await fireEvent.press(screen.getByText('Save booths'));
    expect(onSave).not.toHaveBeenCalled();
  });

  it('TC-SB-12 removing with unsent changes warns; adding only does not', async () => {
    const onSave = jest.fn(async (_b: number[]) => undefined);
    await render(<BoothEditor state="PB" acNo={50} name="Ramesh" current={[31, 33]} unsent={12} lastSyncAt={new Date(Date.now() - 2 * 3600_000).toISOString()} onSave={onSave} />);
    await fireEvent.press(screen.getByTestId('booth-select-box'));
    await waitFor(() => expect(screen.getByTestId('booth-row-97')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('booth-row-97'));
    expect(screen.queryByTestId('booth-unsent-warning')).toBeNull();
    expect(screen.getByText('Save booths')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('booth-row-33'));
    expect(screen.getByTestId('booth-unsent-warning').props.children).toBe('Ramesh has 12 changes not sent yet (last sync 2 h ago). Removing booth 33 may refuse them.');
    await fireEvent.press(screen.getByText('Remove anyway and save'));
    expect(onSave).toHaveBeenCalledWith([31, 97]);
  });
});

describe('O1', () => {
  // TC-SB-15 (admin and volunteer code untouched) applied to the super-admin-booths release only; retired by
  // spec admin-booths (owner 2026-12-07 "fix all issues"), which changes those screens on purpose.

  it('TC-AB-16a tasks a removal takes away: only tasks left with none of the booths (AB12)', () => {
    const tasks = [
      { id: 'a', name: 'Door to door', parts: [1] },
      { id: 'b', name: 'Women', parts: [1, 2] },
      { id: 'c', name: 'Whole AC', parts: null },
      { id: 'd', name: 'Other booth', parts: [7] },
    ];
    expect(tasksLost(tasks, [1, 2], [2]).map((x) => x.id)).toEqual(['a']);
    expect(tasksLost(tasks, [1, 2], [3]).map((x) => x.id)).toEqual(['a', 'b']);
    expect(tasksLost(tasks, [1, 2], [1, 2])).toEqual([]);
  });

  it('TC-AB-16b crowded booths: 3 or more volunteers after adding (AB9)', () => {
    const others = new Map([[97, ['Asha', 'Ravi']], [98, ['Asha']]]);
    expect(crowded([97, 98, 99], others)).toEqual([{ no: 97, n: 3 }]);
    expect(crowded([97], undefined)).toEqual([]);
  });
});
