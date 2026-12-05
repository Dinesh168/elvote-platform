/** TC-IS-29/30/32, TC-DV-10, TC-LC-1..3 (docs/test-cases/issues.md, disable-volunteer.md, location-consent.md). */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import en from '@/i18n/en.json';
import hi from '@/i18n/hi.json';
import pa from '@/i18n/pa.json';
import { useOutbox } from '@/stores/outbox';
import { CATEGORY_ICON, validTitle } from './logic';
import { useIssueOutbox, type QueuedIssue } from './outbox';
import { ISSUE_CATEGORIES } from '@/api/issuesApi';

const LOCATION_TEXT = 'ELVOTE requires access to your location solely to verify your presence at your assigned polling station on polling day. Your location is not used for routine field activities or advertising purposes.';
// spec whatsapp-mylocation M1 (owner 2026-12-01): the phone's own permission text also covers the admin's My location.
const NATIVE_TEXT = 'ELVOTE uses your location only to verify your presence at your assigned polling station on polling day, and to show an admin where they are on the map when they tap My location. Your location is not used for routine field activities or advertising purposes.';
const q = (id: string, title = 'Hand pump broken'): QueuedIssue => ({ mid: 'm1', by: 'Suresh', issue: { id, booth: 112, category: 'water', title } });
const err = (status: number, code: string) => Object.assign(new Error(code), { status, code });

describe('issue queue (TC-IS-29)', () => {
  beforeEach(() => useIssueOutbox.setState({ items: [], problems: [], draining: false }));

  it('sends in order; ok and duplicate leave, refusals go to problems, network keeps the rest', async () => {
    ['a', 'b', 'c', 'd'].forEach((id) => useIssueOutbox.getState().add(q(id)));
    const sent: string[] = [];
    const n = await useIssueOutbox.getState().drain({
      create: async (_mid, i) => {
        sent.push(i.id);
        if (i.id === 'b') throw err(403, 'booth_forbidden');
        if (i.id === 'c') throw err(0, 'network');
      },
    });
    expect(n).toBe(1);
    expect(sent).toEqual(['a', 'b', 'c']);
    expect(useIssueOutbox.getState().items.map((x) => x.issue.id)).toEqual(['c', 'd']);
    expect(useIssueOutbox.getState().problems.map((p) => [p.item.issue.id, p.code])).toEqual([['b', 'booth_forbidden']]);
  });

  it('adding the same id twice keeps one; retry puts a problem back', async () => {
    useIssueOutbox.getState().add(q('a'));
    useIssueOutbox.getState().add(q('a', 'Hand pump broken again'));
    expect(useIssueOutbox.getState().items).toHaveLength(1);
    await useIssueOutbox.getState().drain({ create: async () => { throw err(422, 'invalid'); } });
    useIssueOutbox.getState().retry('a');
    expect(useIssueOutbox.getState().items).toHaveLength(1);
    expect(useIssueOutbox.getState().problems).toHaveLength(0);
  });

  it('TC-DV-10 a disabled volunteer’s queued issue is refused, not retried forever', async () => {
    useIssueOutbox.getState().add(q('a'));
    await useIssueOutbox.getState().drain({ create: async () => { throw err(403, 'paused'); } });
    expect(useIssueOutbox.getState().items).toHaveLength(0);
    expect(useIssueOutbox.getState().problems[0].code).toBe('paused');
  });
});

describe('voter changes of a disabled volunteer (TC-DV-10)', () => {
  beforeEach(() => useOutbox.setState({ items: [], problems: [], draining: false, lastSyncedAt: null, lastError: null }));
  it('moves them to problems, keeps nothing waiting', async () => {
    useOutbox.getState().enqueue({ voterId: 'v1', mid: 'm1', patch: { group: 'our' } });
    useOutbox.getState().enqueue({ voterId: 'v2', mid: 'm1', patch: { group: 'opp' } });
    await useOutbox.getState().drain(async () => { throw err(403, 'paused'); });
    expect(useOutbox.getState().items).toHaveLength(0);
    expect(useOutbox.getState().problems.map((p) => p.code)).toEqual(['paused', 'paused']);
  });
});

describe('form rules (TC-IS-30)', () => {
  it('title 3–120 letters', () => {
    expect(validTitle('ab')).toBe(false);
    expect(validTitle('  ab  ')).toBe(false);
    expect(validTitle('abc')).toBe(true);
    expect(validTitle('x'.repeat(121))).toBe(false);
  });
  it('every category has an icon', () => {
    for (const c of ISSUE_CATEGORIES) expect(CATEGORY_ICON[c]).toBeTruthy();
  });
});

describe('languages (TC-IS-32)', () => {
  const flat = (o: object, p = ''): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${p}${k}.`) : [`${p}${k}`]));
  const pick = (d: Record<string, unknown>) => flat({ issues: d.issues, dv: d.dv }).sort();
  it('hi and pa have every issues / disable string, translated', () => {
    const keys = pick(en as never);
    expect(pick(hi as never)).toEqual(keys);
    expect(pick(pa as never)).toEqual(keys);
    expect((hi as { issues: { title: string } }).issues.title).not.toBe(en.issues.title);
    expect((pa as { issues: { title: string } }).issues.title).not.toBe(en.issues.title);
  });
});

describe('location only for polling day (TC-LC-1..3)', () => {
  const root = path.resolve(__dirname, '../../..');
  it('TC-LC-1 phone permission texts are the owner’s text', () => {
    const app = JSON.parse(readFileSync(path.join(root, 'app.json'), 'utf8'));
    const loc = app.expo.plugins.find((x: unknown) => Array.isArray(x) && x[0] === 'expo-location')[1];
    expect(loc.locationWhenInUsePermission).toBe(NATIVE_TEXT);
    expect(loc.locationAlwaysAndWhenInUsePermission).toBe(NATIVE_TEXT);
  });
  it('TC-LC-2 polling-day explainer text', () => {
    expect(en.pd.gateWhy).toBe(LOCATION_TEXT);
    expect((hi as { pd: { gateWhy: string } }).pd.gateWhy).toContain('ELVOTE');
    expect((pa as { pd: { gateWhy: string } }).pd.gateWhy).toContain('ELVOTE');
  });
  it('TC-LC-3 / TC-WM-5 only the polling-day tracker and the admin My location read the location', () => {
    const files: string[] = [];
    const walk = (d: string) => readdirSync(d).forEach((f) => {
      const p = path.join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f)) files.push(p);
    });
    walk(path.join(root, 'src'));
    const users = files.filter((f) => /requestForegroundPermissionsAsync|requestBackgroundPermissionsAsync|getCurrentPositionAsync|watchPositionAsync|startLocationUpdatesAsync/.test(readFileSync(f, 'utf8')))
      .map((f) => path.relative(root, f).replace(/\\/g, '/'));
    expect(users.sort()).toEqual(['src/features/map/myLocation.ts', 'src/features/pollingDay/tracker.ts']);
  });
});
