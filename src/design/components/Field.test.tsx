/** TC-SP-1..3 (docs/test-cases/show-password.md). */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Field } from './Field';

const reveal = { show: 'Show password', hide: 'Hide password' };
describe('Field show password (spec show-password)', () => {
  it('TC-SP-1/2 eye shows and hides the password, text kept', async () => {
    await render(<Field label="Password" value="abc123" onChangeText={() => {}} secureTextEntry reveal={reveal} />);
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByLabelText('Show password'));
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(false);
    expect(screen.getByLabelText('Password').props.value).toBe('abc123');
    await fireEvent.press(screen.getByLabelText('Hide password'));
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true);
  });
  it('TC-SP-3 no reveal → no eye button', async () => {
    await render(<Field label="Pass key" value="x" onChangeText={() => {}} secureTextEntry />);
    expect(screen.queryByLabelText('Show password')).toBeNull();
  });
});
