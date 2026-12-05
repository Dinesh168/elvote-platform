/** spec nav-back TC-NB-1..3: Back goes to where you came from, across tabs too. */
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), navigate: jest.fn(), replace: jest.fn(), dismiss: jest.fn(), canGoBack: jest.fn(() => true), canDismiss: jest.fn(() => true) },
  usePathname: jest.fn(), useSegments: jest.fn(), useGlobalSearchParams: jest.fn(),
}));

// eslint-disable-next-line import/first
import { router } from 'expo-router';
// eslint-disable-next-line import/first
import { _history, backLeavesTab, goBack } from './navHistory';

const mockRouter = router as unknown as Record<'back' | 'navigate' | 'replace' | 'dismiss' | 'canGoBack' | 'canDismiss', jest.Mock>;

const set = (...e: { path: string; tab: string; params?: Record<string, string>; viaTab?: boolean }[]) => {
  _history.splice(0, _history.length, ...e.map((x) => ({ params: {}, ...x })));
};

beforeEach(() => jest.clearAllMocks());

describe('Back', () => {
  it('TC-NB-1 same tab: router.back()', () => {
    set({ path: '/admin/dashboard', tab: 'admin/(dashboard)' }, { path: '/admin/booth', tab: 'admin/(dashboard)' });
    expect(backLeavesTab()).toBe(false);
    goBack();
    expect(mockRouter.back).toHaveBeenCalled();
    expect(mockRouter.navigate).not.toHaveBeenCalled();
  });

  it('TC-NB-2 opened from another tab (Map → booth): back to the Map, booth taken off the dashboard stack', () => {
    set({ path: '/admin/map', tab: 'admin/map', params: { mode: 'result' } }, { path: '/admin/booth', tab: 'admin/(dashboard)', params: { no: '101' } });
    expect(backLeavesTab()).toBe(true);
    goBack();
    expect(mockRouter.dismiss).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith({ pathname: '/admin/map', params: { mode: 'result' } });
  });

  it('TC-NB-3 nothing before: back if possible, else home', () => {
    set({ path: '/admin/booth', tab: 'admin/(dashboard)' });
    mockRouter.canGoBack.mockReturnValueOnce(false);
    goBack();
    expect(mockRouter.replace).toHaveBeenCalledWith('/');
  });
});

/** TC-I8-1..3 (docs/test-cases/dec06-fixes.md): Back never jumps to the Dashboard while there is a page to go back to. */
describe('dec06-fixes I8', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const nav = require('./navHistory') as typeof import('./navHistory');
  it('TC-I8-1 goBackOr: with a previous page it goes there; with none it uses the fallback', () => {
    set({ path: '/admin/team', tab: 'admin/team' }, { path: '/admin/needs', tab: 'admin/needs' });
    nav.goBackOr('/admin/dashboard');
    expect(mockRouter.navigate).toHaveBeenCalledWith({ pathname: '/admin/team', params: {} });
    expect(mockRouter.replace).not.toHaveBeenCalled();
    jest.clearAllMocks();
    set({ path: '/admin/needs', tab: 'admin/needs' });
    nav.goBackOr('/admin/dashboard');
    expect(mockRouter.replace).toHaveBeenCalledWith('/admin/dashboard');
  });
  it('TC-I8-2 a page opened from another page shows Back; from the bottom bar it does not', () => {
    set({ path: '/admin/dashboard', tab: 'admin/(dashboard)', viaTab: false }, { path: '/admin/tasks', tab: 'admin/tasks', viaTab: false });
    expect(nav.cameFromPage('/admin/tasks')).toBe(true);
    set({ path: '/admin/dashboard', tab: 'admin/(dashboard)', viaTab: false }, { path: '/admin/team', tab: 'admin/team', viaTab: true });
    expect(nav.cameFromPage('/admin/team')).toBe(false);
    set({ path: '/admin/team', tab: 'admin/team', viaTab: false });
    expect(nav.cameFromPage('/admin/team')).toBe(false);
  });
  it('TC-I8-3 no page skips the history Back any more', () => {
    const fs = jest.requireActual<typeof import('node:fs')>('node:fs');
    const path = jest.requireActual<typeof import('node:path')>('node:path');
    const root = path.join(__dirname, '../..');
    const files: string[] = [];
    const walk = (d: string) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx$/.test(e.name) && !/test/.test(e.name) && files.push(path.join(d, e.name))));
    walk(root);
    const bad = files.filter((f) => /router\.canGoBack\(\) \? router\.back\(\)/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(root, f));
    expect(bad).toEqual([]);
    for (const p of ['app/admin/tasks.tsx', 'app/admin/team.tsx', 'app/admin/map.tsx', 'app/admin/(more)/more.tsx']) expect(fs.readFileSync(path.join(root, p), 'utf8')).toContain('<ArrivedBack');
  });
});
