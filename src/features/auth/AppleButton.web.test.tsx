/** TC-AS-O6-1 (docs/test-cases/apple-sign-in.md): the website's Sign in with Apple button. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AppleButton } from './AppleButton.web';

it('TC-AS-O6-1 shows an accessible "Sign in with Apple" button that signs in', async () => {
  const onPress = jest.fn();
  await render(<AppleButton label="Sign in with Apple" onPress={onPress} />);
  const b = screen.getByRole('button', { name: 'Sign in with Apple' });
  expect(screen.getByText('Sign in with Apple')).toBeTruthy();
  await fireEvent.press(b);
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('TC-AS-O6-1 is disabled while a sign-in is running', async () => {
  const onPress = jest.fn();
  await render(<AppleButton label="Sign in with Apple" onPress={onPress} disabled />);
  const b = screen.getByRole('button', { name: 'Sign in with Apple' });
  expect(b).toBeDisabled();
  await fireEvent.press(b);
  expect(onPress).not.toHaveBeenCalled();
});
