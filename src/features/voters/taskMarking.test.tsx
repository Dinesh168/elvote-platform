/** TC-TM-6..9, TC-TM-11..15 (docs/test-cases/task-marking.md): voter card and group buttons. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { Voter } from '@/api/types';
import { GroupPicker } from '@/design/components';
import { useSession } from '@/stores/session';
import { VoterRow } from './VoterRow';
import '@/i18n';

const SAFE = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const wrap = (ui: ReactElement) => <SafeAreaProvider initialMetrics={SAFE}>{ui}</SafeAreaProvider>;
const noop = () => undefined;
const base: Voter = {
  id: 'v1', booth: 112, sno: 239, name: 'Manpreet Kaur', relation: 'W/o', relative: 'Balwinder Singh', age: 41, gender: 'F',
  house: '12', ward: '1', village: 'Gandhi Nagar', epic: 'PBX2034813', residence: 'here', needsHelp: false, group: 'our',
};
const labels = { our: 'Ours', target: 'Target', opp: 'Opp' };

describe('tap the selected group again (TM3)', () => {
  it('TC-TM-7 tapping the selected group clears it', async () => {
    const pick = jest.fn();
    await render(wrap(<GroupPicker value="our" voterName="X" labels={labels} onPick={pick} />));
    await fireEvent.press(screen.getByLabelText('Ours'));
    expect(pick).toHaveBeenCalledWith(null);
  });
  it('TC-TM-8 tapping another group picks it', async () => {
    const pick = jest.fn();
    await render(wrap(<GroupPicker value="our" voterName="X" labels={labels} onPick={pick} />));
    await fireEvent.press(screen.getByLabelText('Target'));
    expect(pick).toHaveBeenCalledWith('target');
  });
  it('TC-TM-9 the voter card passes the clear up', async () => {
    const onGroup = jest.fn();
    await render(wrap(<VoterRow voter={base} open onToggle={noop} onGroup={onGroup} onPatch={noop} />));
    await fireEvent.press(screen.getByLabelText('Our'));
    expect(onGroup).toHaveBeenCalledWith(base, null);
  });
});

describe('visited tag (TM2)', () => {
  it('TC-TM-6 a visited voter shows the Visited tag on the closed card', async () => {
    await render(wrap(<VoterRow voter={base} open={false} onToggle={noop} onGroup={noop} onPatch={noop} taskVisit={{ done: true, name: 'Door to door', onMet: noop }} />));
    expect(screen.getByText('Visited')).toBeTruthy();
  });
});

describe('edit a saved number (TM4)', () => {
  const withPhone = { ...base, mobile: '9876500001' };
  afterEach(() => useSession.setState({ me: null, membershipId: null } as never));

  it('TC-TM-11 Call and Edit number are both shown', async () => {
    await render(wrap(<VoterRow voter={withPhone} open onToggle={noop} onGroup={noop} onPatch={noop} />));
    expect(screen.getByText('Call')).toBeTruthy();
    expect(screen.getByText('Edit number')).toBeTruthy();
  });
  it('TC-TM-12 a new valid number is saved', async () => {
    const onPatch = jest.fn();
    await render(wrap(<VoterRow voter={withPhone} open onToggle={noop} onGroup={noop} onPatch={onPatch} />));
    await fireEvent.press(screen.getByText('Edit number'));
    const box = screen.getByDisplayValue('9876500001');
    await fireEvent.changeText(box, '9876500002');
    await fireEvent(box, 'submitEditing');
    expect(onPatch).toHaveBeenCalledWith(withPhone, { mobile: '9876500002' });
  });
  it('TC-TM-13 an empty or short number is never saved', async () => {
    const onPatch = jest.fn();
    await render(wrap(<VoterRow voter={withPhone} open onToggle={noop} onGroup={noop} onPatch={onPatch} />));
    await fireEvent.press(screen.getByText('Edit number'));
    const box = screen.getByDisplayValue('9876500001');
    await fireEvent.changeText(box, '');
    await fireEvent(box, 'submitEditing');
    await fireEvent.changeText(box, '98765');
    await fireEvent(box, 'blur');
    expect(onPatch).not.toHaveBeenCalled();
  });
  it('TC-TM-14 the same number closes the box without saving', async () => {
    const onPatch = jest.fn();
    await render(wrap(<VoterRow voter={withPhone} open onToggle={noop} onGroup={noop} onPatch={onPatch} />));
    await fireEvent.press(screen.getByText('Edit number'));
    await fireEvent(screen.getByDisplayValue('9876500001'), 'submitEditing');
    expect(onPatch).not.toHaveBeenCalled();
    expect(screen.queryByDisplayValue('9876500001')).toBeNull();
  });
  it('TC-TM-15 no Edit number without the add-phone ability', async () => {
    useSession.setState({ membershipId: 'm1', me: { user: { id: 'u1', name: 'V', mobile: '9000000001' }, memberships: [{ id: 'm1', role: 'volunteer', status: 'approved', partyName: 'INC', stateCode: 'PB', acNo: 151, acName: 'Kharar', booths: [112], deny: ['addPhone'] }] } } as never);
    await render(wrap(<VoterRow voter={withPhone} open onToggle={noop} onGroup={noop} onPatch={noop} />));
    expect(screen.queryByText('Edit number')).toBeNull();
  });
});
