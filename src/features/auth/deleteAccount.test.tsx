/** TC-AS-O4-1, TC-AS-O4-2 (docs/test-cases/apple-sign-in.md): deleting an account that signs in with Apple. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

const calls: string[] = [];
const mockFresh = jest.fn(async (_p?: string): Promise<string> => { calls.push('fresh'); return 'apple-fresh-token-0123456789'; });
jest.mock('./firebaseAuth', () => ({
  firebaseOn: () => true,
  signInMethod: async () => 'apple',
  freshToken: (p?: string) => mockFresh(p),
  revokeAppleAccess: jest.fn(async () => { calls.push('revoke'); }),
  signOutFirebase: jest.fn(async () => { calls.push('signOut'); }),
}));
const mockDelete = jest.fn(async (_t: string) => { calls.push('server'); return { dueAt: '2026-12-20T00:00:00Z' }; });
jest.mock('@/api/adminApi', () => ({ authApi: { deleteWithToken: (t: string) => mockDelete(t) } }));
jest.mock('expo-router', () => ({ router: { replace: jest.fn() }, Redirect: () => null }));
jest.mock('@/features/shell/AuthScreen', () => ({ AuthScreen: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('@/features/data', () => ({ clearDeviceCache: jest.fn(async () => undefined) }));
jest.mock('@/features/session/session', () => ({ ensureSynced: async () => true, unsentCount: () => 0 }));
jest.mock('@/stores/outbox', () => ({ useOutbox: (f: (o: { items: unknown[]; problems: unknown[] }) => unknown) => f({ items: [], problems: [] }) }));
const mockSignOut = jest.fn(async () => { calls.push('appSignOut'); });
jest.mock('@/stores/session', () => {
  const state = { me: { user: { mobile: '9811100031' } }, signOut: () => mockSignOut() };
  const useSession = (f: (s: typeof state) => unknown) => f(state);
  useSession.getState = () => state;
  return { useSession };
});

// eslint-disable-next-line import/first
import DeleteAccount from '@/app/delete-account';

beforeEach(() => { jest.clearAllMocks(); calls.length = 0; });

it('TC-AS-O4-1 Apple account: sign in with Apple again, server deletes, then Apple access is revoked and the app signs out', async () => {
  await render(<DeleteAccount />);
  expect(await screen.findByText('To confirm, you will sign in with Apple once more.')).toBeTruthy();
  expect(screen.queryByLabelText('Password')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
  await fireEvent.press(screen.getByRole('button', { name: 'Delete my account' }));
  await waitFor(() => expect(mockSignOut).toHaveBeenCalled());
  expect(mockFresh).toHaveBeenCalledWith(undefined);
  expect(mockDelete).toHaveBeenCalledWith('apple-fresh-token-0123456789');
  expect(calls).toEqual(['fresh', 'server', 'revoke', 'signOut', 'appSignOut']);
});

it('TC-AS-O4-2 closing the Apple sheet deletes nothing and shows nothing', async () => {
  mockFresh.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'ERR_REQUEST_CANCELED' }));
  await render(<DeleteAccount />);
  await screen.findByText('To confirm, you will sign in with Apple once more.');
  await fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
  await fireEvent.press(screen.getByRole('button', { name: 'Delete my account' }));
  await waitFor(() => expect(mockFresh).toHaveBeenCalled());
  expect(mockDelete).not.toHaveBeenCalled();
  expect(mockSignOut).not.toHaveBeenCalled();
  expect(screen.queryByText(/Could not sign in/)).toBeNull();
});
