/**
 * Sign-in on the website (spec accounts-access AC1, AC2, AC13; apple-sign-in O6): Apple and Google pop-ups (redirect
 * when pop-ups are blocked) and email + password, through the Firebase JS SDK. The app then trades the Firebase ID token for its own session.
 * Active only when the build sets EXPO_PUBLIC_AUTH_MODE=firebase. The Firebase web config is public by design.
 */
import type { Auth, User } from 'firebase/auth';

export const firebaseOn = () => process.env.EXPO_PUBLIC_AUTH_MODE === 'firebase';

/** The website always offers Google (the phone version hides it in Expo Go). */
export const googleAvailable = () => true;

/** Sign in with Apple on the website (spec apple-sign-in O6, ASD4): same Apple ID → same account as the iPhone app. */
export const appleAvailable = () => true;

export type SignInMethod = 'google' | 'apple' | 'password';

const cfg = () => ({
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
});

type Loader = () => Promise<[typeof import('firebase/app'), typeof import('firebase/auth')]>;
// Firebase loads only when sign-in is used (keeps it out of the website's first load).
let load: Loader = () => Promise.all([import('firebase/app'), import('firebase/auth')]);
/** Tests only: jest cannot run import(); hand the (mocked) modules in directly. */
export function setFirebaseLoader(l: Loader) {
  load = l;
}

async function fb(): Promise<{ a: typeof import('firebase/auth'); auth: Auth }> {
  const [{ getApps, initializeApp }, a] = await load();
  const app = getApps()[0] ?? initializeApp(cfg());
  const auth = a.getAuth(app);
  await auth.authStateReady();
  return { a, auth };
}

const err = (code: string) => Object.assign(new Error(code), { code });

/** Google. Returns the ID token, or never resolves when the page goes to Google (redirect fallback). */
export async function googleSignIn(lang = 'en'): Promise<string> {
  const { a, auth } = await fb();
  auth.languageCode = lang;
  const p = new a.GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  try {
    const c = await a.signInWithPopup(auth, p);
    return c.user.getIdToken();
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await a.signInWithRedirect(auth, p);
      return new Promise<string>(() => undefined);
    }
    throw e;
  }
}

/** Apple's sign-in (O6): email + name, in the app's language where Apple has it. */
function appleProvider(a: typeof import('firebase/auth'), lang: string) {
  const p = new a.OAuthProvider('apple.com');
  p.addScope('email');
  p.addScope('name');
  p.setCustomParameters({ locale: lang });
  return p;
}

/** Apple. Returns the ID token, or never resolves when the page goes to Apple (redirect fallback, like Google). */
export async function appleSignIn(lang = 'en'): Promise<string> {
  const { a, auth } = await fb();
  const p = appleProvider(a, lang);
  try {
    const c = await a.signInWithPopup(auth, p);
    return c.user.getIdToken();
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await a.signInWithRedirect(auth, p);
      return new Promise<string>(() => undefined);
    }
    throw e;
  }
}

/** The Apple access token from the last re-sign-in, kept in memory only, to revoke after deletion (O6). */
let appleAccessToken: string | null = null;

/** After the server accepted the deletion: revoke the Apple sign-in (best effort; never blocks the deletion). */
export async function revokeAppleAccess(): Promise<void> {
  const t = appleAccessToken;
  appleAccessToken = null;
  if (!t) return;
  const { a, auth } = await fb();
  await a.revokeAccessToken(auth, t).catch(() => undefined);
}

/** After a redirect sign-in, the token when the page comes back from Google or Apple. */
export async function redirectToken(): Promise<string | null> {
  if (!firebaseOn()) return null;
  const { a, auth } = await fb();
  const r = await a.getRedirectResult(auth).catch(() => null);
  return r?.user ? r.user.getIdToken() : null;
}

/** Email + password. `unverified` = the account exists but the email link was not opened yet. */
export async function emailSignIn(email: string, password: string): Promise<{ token?: string; unverified?: boolean }> {
  const { a, auth } = await fb();
  const c = await a.signInWithEmailAndPassword(auth, email.trim(), password);
  if (!c.user.emailVerified) return { unverified: true };
  return { token: await c.user.getIdToken(true) };
}

export async function emailCreate(email: string, password: string, lang = 'en') {
  const { a, auth } = await fb();
  auth.languageCode = lang;
  const c = await a.createUserWithEmailAndPassword(auth, email.trim(), password);
  await a.sendEmailVerification(c.user);
}

export async function resendVerification() {
  const { a, auth } = await fb();
  if (!auth.currentUser) throw err('auth/no-current-user');
  await a.sendEmailVerification(auth.currentUser);
}

/** After the person opened the email link: the token, or null while still not verified. */
export async function verifiedToken(): Promise<string | null> {
  const { auth } = await fb();
  const u = auth.currentUser;
  if (!u) throw err('auth/no-current-user');
  await u.reload();
  return u.emailVerified ? u.getIdToken(true) : null;
}

export async function resetPassword(email: string, lang = 'en') {
  const { a, auth } = await fb();
  auth.languageCode = lang;
  await a.sendPasswordResetEmail(auth, email.trim());
}

export async function signOutFirebase() {
  if (!firebaseOn()) return;
  const { a, auth } = await fb();
  await a.signOut(auth).catch(() => undefined);
}

/** How the person signed in on this device (for account deletion: Google or Apple again, or the password). */
export async function signInMethod(): Promise<SignInMethod | null> {
  if (!firebaseOn()) return null;
  const { auth } = await fb();
  const p = auth.currentUser?.providerData[0]?.providerId;
  return p === 'google.com' ? 'google' : p === 'apple.com' ? 'apple' : p === 'password' ? 'password' : null;
}

/** AC13: sign in again (fresh token) before deleting the account. */
export async function freshToken(password?: string): Promise<string> {
  const { a, auth } = await fb();
  const u: User | null = auth.currentUser;
  if (password) {
    if (!u?.email) throw err('auth/no-current-user');
    const c = await a.reauthenticateWithCredential(u, a.EmailAuthProvider.credential(u.email, password));
    return c.user.getIdToken(true);
  }
  if (u?.providerData[0]?.providerId === 'apple.com') {
    // Apple accounts confirm with Apple again; keep its access token to revoke after the deletion (O6).
    const c = await a.reauthenticateWithPopup(u, appleProvider(a, auth.languageCode ?? 'en'));
    appleAccessToken = a.OAuthProvider.credentialFromResult(c)?.accessToken ?? null;
    return c.user.getIdToken(true);
  }
  const p = new a.GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  const c = u ? await a.reauthenticateWithPopup(u, p) : await a.signInWithPopup(auth, p);
  return c.user.getIdToken(true);
}
