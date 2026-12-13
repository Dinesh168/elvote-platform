/** TC-AS-O6-2, TC-AS-O6-3 (docs/test-cases/apple-sign-in.md): Sign in with Apple on the website (Firebase JS SDK). */
type Prov = { providerId: string; scopes: string[]; params: Record<string, string> };

const user = { providerData: [{ providerId: 'apple.com' }], getIdToken: jest.fn(async () => 'apple-web-token-0123456789') };
const mockAuth: { currentUser: typeof user | null; languageCode: string | null; authStateReady: () => Promise<void> } = {
  currentUser: null, languageCode: null, authStateReady: async () => undefined,
};
const made: Prov[] = [];
const mockPopup = jest.fn(async (_a: unknown, _p: Prov) => ({ user }));
const mockRedirect = jest.fn(async () => undefined);
const mockReauth = jest.fn(async (_u: unknown, _p: Prov) => ({ user, _apple: 'access-token-abc' }));
const mockRevoke = jest.fn(async () => undefined);

jest.mock('firebase/app', () => ({ getApps: () => [{}], initializeApp: () => ({}) }));
jest.mock('firebase/auth', () => {
  class OAuthProvider {
    providerId: string;
    scopes: string[] = [];
    params: Record<string, string> = {};
    constructor(id: string) { this.providerId = id; made.push(this); }
    addScope(s: string) { this.scopes.push(s); return this; }
    setCustomParameters(p: Record<string, string>) { this.params = p; return this; }
    static credentialFromResult(r: { _apple?: string }) { return r._apple ? { accessToken: r._apple } : null; }
  }
  class GoogleAuthProvider extends OAuthProvider { constructor() { super('google.com'); } }
  return {
    getAuth: () => mockAuth,
    OAuthProvider,
    GoogleAuthProvider,
    signInWithPopup: (a: unknown, p: Prov) => mockPopup(a, p),
    signInWithRedirect: () => mockRedirect(),
    reauthenticateWithPopup: (u: unknown, p: Prov) => mockReauth(u, p),
    revokeAccessToken: (...a: unknown[]) => mockRevoke(...(a as [])),
  };
});

// The website module (Metro picks firebaseAuth.ts for web; jest's default platform would pick the .native file).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const web = require('./firebaseAuth.ts') as typeof import('./firebaseAuth');
// eslint-disable-next-line @typescript-eslint/no-require-imports
web.setFirebaseLoader(async () => [require('firebase/app'), require('firebase/auth')]);

beforeEach(() => {
  jest.clearAllMocks();
  made.length = 0;
  mockAuth.currentUser = null;
  process.env.EXPO_PUBLIC_AUTH_MODE = 'firebase';
});

describe('website: Sign in with Apple (O6)', () => {
  it('is offered on the website', () => {
    expect(web.appleAvailable()).toBe(true);
  });

  it('TC-AS-O6-2 Apple pop-up with email + name → ID token', async () => {
    await expect(web.appleSignIn('hi')).resolves.toBe('apple-web-token-0123456789');
    const p = mockPopup.mock.calls[0][1];
    expect(p.providerId).toBe('apple.com');
    expect(p.scopes).toEqual(expect.arrayContaining(['email', 'name']));
    expect(p.params.locale).toBe('hi');
  });

  it('TC-AS-O6-2 pop-up blocked → goes to Apple and back (redirect)', async () => {
    mockPopup.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'auth/popup-blocked' }));
    void web.appleSignIn('en');
    await new Promise((r) => setTimeout(r, 0));
    expect(mockRedirect).toHaveBeenCalled();
  });

  it('closing the Apple pop-up is passed on as a cancel', async () => {
    mockPopup.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'auth/popup-closed-by-user' }));
    await expect(web.appleSignIn('en')).rejects.toMatchObject({ code: 'auth/popup-closed-by-user' });
  });

  it('an Apple account is recognised for account deletion', async () => {
    mockAuth.currentUser = user;
    await expect(web.signInMethod()).resolves.toBe('apple');
  });

  it('TC-AS-O6-3 delete: re-authenticate with Apple, then revoke with the Apple access token', async () => {
    mockAuth.currentUser = user;
    await expect(web.freshToken()).resolves.toBe('apple-web-token-0123456789');
    expect(mockReauth.mock.calls[0][1].providerId).toBe('apple.com');
    await web.revokeAppleAccess();
    expect(mockRevoke).toHaveBeenCalledWith(mockAuth, 'access-token-abc');
    // Only once: the token is not kept after use.
    await web.revokeAppleAccess();
    expect(mockRevoke).toHaveBeenCalledTimes(1);
  });

  it('a Google account still re-authenticates with Google', async () => {
    mockAuth.currentUser = { ...user, providerData: [{ providerId: 'google.com' }] };
    await web.freshToken();
    expect(mockReauth.mock.calls[0][1].providerId).toBe('google.com');
    await web.revokeAppleAccess();
    expect(mockRevoke).not.toHaveBeenCalled();
  });
});
