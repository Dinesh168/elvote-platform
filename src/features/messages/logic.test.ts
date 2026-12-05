/** TC-MV-1..4, TC-MV-8 (docs/test-cases/message-volunteers.md). */
import en from '@/i18n/en.json';
import hi from '@/i18n/hi.json';
import pa from '@/i18n/pa.json';
import { initialChoice, placeBooths, recipients, tickState, toggleAll, whyOff, type PlaceRow, type Vol } from './logic';
import { pageArgs } from './params';

const v = (id: string, booths: number[], quiet = false): Vol => ({ membershipId: id, userId: `u${id}`, name: id, booths, quiet, days: quiet ? 4 : 0 });
const vols = [v('a', [112], true), v('b', [113]), v('c', [200], true), v('d', [])];
const rows: PlaceRow[] = [
  { no: 112, zoneId: 'z1', block: 'B1', area: 'A1' },
  { no: 113, zoneId: 'z1', block: 'B2', area: 'A1' },
  { no: 200, zoneId: 'z2', block: 'B2', area: 'A2' },
];

describe('W1/W2/W5 who gets it', () => {
  it('TC-MV-1 whole assembly / several blocks / zones / booths / volunteers, with and without quiet only', () => {
    expect(recipients(vols, rows, 'all', [], false)).toEqual(['a', 'b', 'c', 'd']);
    expect(recipients(vols, rows, 'all', [], true)).toEqual(['a', 'c']);
    expect(recipients(vols, rows, 'blocks', ['B1', 'B2'], false)).toEqual(['a', 'b', 'c']);
    expect(recipients(vols, rows, 'blocks', ['B2'], true)).toEqual(['c']);
    expect(recipients(vols, rows, 'zones', ['z1'], false)).toEqual(['a', 'b']);
    expect(recipients(vols, rows, 'booths', ['113', '200'], false)).toEqual(['b', 'c']);
    expect(recipients(vols, rows, 'people', ['d', 'a'], false)).toEqual(['a', 'd']);
    expect(recipients(vols, rows, 'blocks', [], false)).toEqual([]);
  });
});

describe('W4 where the page was opened', () => {
  it('TC-MV-2 team / quiet / booth / block / zone / area page', () => {
    expect(initialChoice('team', null, vols, rows)).toEqual({ kind: 'all', picked: [], quiet: false });
    expect(initialChoice('quiet', null, vols, rows)).toEqual({ kind: 'all', picked: [], quiet: true });
    expect(initialChoice('place', { view: 'zone', booth: 112 }, vols, rows)).toEqual({ kind: 'booths', picked: ['112'], quiet: false });
    expect(initialChoice('place', { view: 'block', key: 'B2' }, vols, rows)).toEqual({ kind: 'blocks', picked: ['B2'], quiet: false });
    expect(initialChoice('place', { view: 'zone', key: 'z1' }, vols, rows)).toEqual({ kind: 'zones', picked: ['z1'], quiet: false });
    expect(initialChoice('place', { view: 'area', key: 'A1' }, vols, rows)).toEqual({ kind: 'people', picked: ['a', 'b'], quiet: false });
  });

  it('TC-MV-3 booths of a zone / block / area / booth; none = whole assembly', () => {
    expect([...placeBooths(rows, { view: 'zone', key: 'z1' })!]).toEqual([112, 113]);
    expect([...placeBooths(rows, { view: 'block', key: 'B2' })!]).toEqual([113, 200]);
    expect([...placeBooths(rows, { view: 'area', key: 'A2' })!]).toEqual([200]);
    expect([...placeBooths(rows, { view: 'zone', booth: 112 })!]).toEqual([112]);
    expect(placeBooths(rows, { view: 'zone' })).toBeNull();
  });

  it('route params', () => {
    expect(pageArgs({}, 'team')).toEqual({ from: 'team', place: null });
    expect(pageArgs({ from: 'place', view: 'block', key: 'B2' }, 'team')).toEqual({ from: 'place', place: { view: 'block', key: 'B2', booth: undefined } });
    expect(pageArgs({ booth: '112' }, 'quiet')).toEqual({ from: 'quiet', place: { view: 'zone', key: undefined, booth: 112 } });
    expect(pageArgs({ from: 'evil', booth: 'x' }, 'quiet')).toEqual({ from: 'quiet', place: null });
  });
});

describe('W2 select all in the drop-down', () => {
  it('ticks all, then none; shows some', () => {
    let t = new Set(['x']);
    expect(tickState(t, ['x', 'y'])).toBe('some');
    t = toggleAll(t, ['x', 'y']);
    expect(tickState(t, ['x', 'y'])).toBe('all');
    t = toggleAll(t, ['x', 'y']);
    expect(tickState(t, ['x', 'y'])).toBe('none');
  });
});

describe('M5 why Send is off', () => {
  it('TC-MV-4', () => {
    const base = { ticked: 3, due: 3, message: 'thanks' as const, text: '', left: 5 };
    expect(whyOff(base)).toBeNull();
    expect(whyOff({ ...base, ticked: 0 })).toBe('pick');
    expect(whyOff({ ...base, message: null })).toBe('write');
    expect(whyOff({ ...base, message: null, text: 'x'.repeat(301) })).toBe('long');
    expect(whyOff({ ...base, left: 0 })).toBe('limit');
    expect(whyOff({ ...base, due: 0 })).toBe('recent');
  });
});

describe('TC-MV-8 strings', () => {
  const keys = ['mv.title', 'mv.open', 'mv.who', 'mv.what', 'mv.preview', 'mv.previewTitle', 'mv.selectAll', 'mv.clear', 'mv.sendTo',
    'mv.kind.all', 'mv.kind.blocks', 'mv.kind.zones', 'mv.kind.booths', 'mv.kind.people', 'mv.which.blocks', 'mv.which.zones', 'mv.which.booths', 'mv.which.people',
    'mv.tapToChoose', 'mv.quietOnly', 'mv.goes_one', 'mv.goes_other', 'mv.doneN', 'mv.more', 'mv.optSub', 'mv.everyone',
    'mv.quietDays_one', 'mv.quietDays_other', 'mv.never', 'mv.send_one', 'mv.send_other',
    'mv.why.pick', 'mv.why.write', 'mv.why.long', 'mv.why.limit', 'mv.why.recent', 'mv.recent_one', 'mv.recent_other', 'mv.done', 'mv.again', 'mv.skipped',
    'mv.noneShown', 'mv.empty', 'mv.tpl.booth_needs_you', 'mv.tpl.days_left', 'mv.tpl.call_me', 'mv.tpl.team_meeting', 'mv.tpl.send_work', 'mv.tpl.thanks',
    'mv.full.booth_needs_you', 'mv.full.days_left', 'mv.full.call_me'];
  const get = (o: unknown, k: string) => k.split('.').reduce<unknown>((x, p) => (x as Record<string, unknown> | undefined)?.[p], o);
  it.each([['en', en], ['hi', hi], ['pa', pa]])('%s has every key', (_l, json) => {
    for (const k of keys) expect(typeof get(json, k)).toBe('string');
  });
});

/** TC-ML-6 (docs/test-cases/message-no-limit.md): with no `left` from the server the page never says "limit". */
describe('message-no-limit R1', () => {
  it('TC-ML-6 no left → never "limit"; Send allowed', () => {
    expect(whyOff({ ticked: 3, due: 3, message: 'thanks', text: '', left: undefined })).toBeNull();
    const fs = jest.requireActual<typeof import('node:fs')>('node:fs');
    const path = jest.requireActual<typeof import('node:path')>('node:path');
    for (const l of ['en', 'hi', 'pa']) expect(JSON.parse(fs.readFileSync(path.join(__dirname, `../../i18n/${l}.json`), 'utf8')).mv.alreadySent).toBeTruthy();
  });
});
