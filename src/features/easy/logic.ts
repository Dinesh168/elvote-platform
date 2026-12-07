import type { TFunction } from 'i18next';
/**
 * spec easy-redesign: list filters, sorts, house colours, shortcut counts (volunteer) and the admin numbers
 * (metric definitions, totals, who leads, Complete-data rows). Pure functions; screens only render.
 */
import type { GroupCode, Residence, Voter } from '@/api/types';
import { voterNames } from '@/features/session/localize';
import { bandCounts, houseBand, houseKeys, type HouseBand } from './houseKeys';
import { closeness, rankText } from '@/lib/search';

// ---------- Volunteer: filters ----------
export type Grp = GroupCode | 'none';
export type AgeBand = 'a1' | 'a2' | 'a3' | 'a4';
export interface VoterFilters {
  grp?: Grp;
  mobile?: 'with' | 'without' | 'added'; // spec dec06-fixes I9: added = collected by the team
  age?: AgeBand;
  sex?: 'M' | 'F' | 'T';
  res?: Residence;
  help?: 'yes';
  voted?: 'yes' | 'no';
  /** spec house-size V1: size of the voter's house (needs the size map, see houseSizeOf). */
  hs?: HouseBand;
}
export type FilterKey = keyof VoterFilters;
export const FILTER_KEYS: FilterKey[] = ['grp', 'mobile', 'age', 'sex', 'res', 'help', 'voted', 'hs'];

/** Age bands as the server counts them (stats_booth): first time voter 18–22, young 18–34, middle 35–59, 60+. */
export const ageIn = (a: number, band: AgeBand) =>
  band === 'a1' ? a >= 18 && a <= 22 : band === 'a2' ? a >= 18 && a <= 34 : band === 'a3' ? a >= 35 && a <= 59 : a >= 60;

export function matchVoter(v: Voter, f: VoterFilters, sizeOf?: Map<string, HouseBand>): boolean {
  if (f.hs && sizeOf?.get(v.id) !== f.hs) return false;
  if (f.grp && (f.grp === 'none' ? !!v.group : v.group !== f.grp)) return false;
  if (f.mobile === 'with' && !v.mobile) return false;
  if (f.mobile === 'without' && v.mobile) return false;
  if (f.mobile === 'added' && !v.phoneAdded) return false;
  if (f.age && !ageIn(v.age, f.age)) return false;
  if (f.sex && v.gender !== f.sex) return false;
  if (f.res && v.residence !== f.res) return false;
  if (f.help === 'yes' && !v.needsHelp) return false;
  if (f.voted === 'yes' && !v.votedAt) return false;
  if (f.voted === 'no' && v.votedAt) return false;
  return true;
}

export const activeKeys = (f: VoterFilters): FilterKey[] => FILTER_KEYS.filter((k) => f[k] !== undefined);
export function withoutKey(f: VoterFilters, k: FilterKey): VoterFilters {
  const n = { ...f };
  delete n[k];
  return n;
}
export function toggleFilter(f: VoterFilters, k: FilterKey, val: string): VoterFilters {
  return f[k] === val ? withoutKey(f, k) : ({ ...f, [k]: val } as VoterFilters);
}

/** Name (English or regional), relative, EPIC (3+ letters), serial number, house number. */
export function searchVoter(v: Voter, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  if (/^\d+$/.test(s)) return String(v.sno) === s || v.house.toLowerCase() === s;
  if (s.length >= 3 && v.epic.toLowerCase().includes(s)) return true;
  // spec phones-meetings-search A8: word starts and spelling variants ("pla", "am" in "Plata, Amister", Sharma = Sarma)
  if (rankText(s, [...voterNames(v), v.relative]) !== null) return true;
  return v.house.toLowerCase() === s;
}
/** A8: voters whose name is a close spelling of the search (shown after "Did you mean" when few match). */
const closeVoter = (v: Voter, q: string) => !/^\d+$/.test(q.trim()) && closeness(q, [...voterNames(v), v.relative]) !== null;

export type VoterSort = 'sno' | 'name' | 'young' | 'old' | 'house';
export const VOTER_SORTS: VoterSort[] = ['sno', 'name', 'young', 'old', 'house'];
const houseKey = (h: string) => {
  const n = parseInt(h, 10);
  return Number.isNaN(n) ? Number.MAX_SAFE_INTEGER : n;
};
export function sortVoters(list: Voter[], s: VoterSort): Voter[] {
  const out = [...list];
  if (s === 'name') out.sort((a, b) => a.name.localeCompare(b.name));
  else if (s === 'young') out.sort((a, b) => a.age - b.age || a.sno - b.sno);
  else if (s === 'old') out.sort((a, b) => b.age - a.age || a.sno - b.sno);
  else if (s === 'house') out.sort((a, b) => houseKey(a.house) - houseKey(b.house) || a.house.localeCompare(b.house) || a.sno - b.sno);
  else out.sort((a, b) => a.sno - b.sno);
  return out;
}

/**
 * spec voter-surname-epic V2: the voter just marked stays in the list (card open) although they no longer match, until
 * the card closes, another voter opens, or the filter / search changes (`keep` holds the filter and search it was set under).
 */
export interface Keep { id: string; f: VoterFilters; q: string }
export function visibleVoters(list: Voter[], f: VoterFilters, q: string, sort: VoterSort, keep: Keep | null, sizeOf?: Map<string, HouseBand>): Voter[] {
  const k = keep && keep.f === f && keep.q === q ? keep.id : null;
  const inF = list.filter((v) => v.id === k || matchVoter(v, f, sizeOf));
  const hit = sortVoters(inF.filter((v) => v.id === k || searchVoter(v, q)), sort);
  // spec phones-meetings-search A8: few hits → close spellings follow (marked by closeIds for a "Did you mean" line)
  if (!q.trim() || hit.length >= 3) return hit;
  const ids = new Set(hit.map((v) => v.id));
  return [...hit, ...sortVoters(inF.filter((v) => !ids.has(v.id) && closeVoter(v, q)), sort).slice(0, 10)];
}
/** A8: ids of voters shown only as close spellings (not matching the search as typed). */
export const isCloseOnly = (v: Voter, q: string) => !!q.trim() && !searchVoter(v, q);
export const isLeaving = (v: Voter, f: VoterFilters, q: string, sizeOf?: Map<string, HouseBand>) => !(matchVoter(v, f, sizeOf) && searchVoter(v, q));

/** spec voter-surname-epic A1: Show = whole assembly / one zone / one booth → surnames API filter. */
export type SurnameScope = 'assembly' | 'zone' | 'booth';
export function surnameScope(scope: SurnameScope, zone: string | undefined, booth: number | undefined): { zone?: string; booth?: number } {
  if (scope === 'zone' && zone) return { zone };
  if (scope === 'booth' && booth) return { booth };
  return {};
}

// ---------- Houses ----------
/** House colour (owner 2026-11-24): the group most people met in it belong to; a tie counts as Swing; nobody met = left. */
export type HouseColour = GroupCode | 'left';
export function houseColour(members: Voter[]): HouseColour {
  const c = { our: 0, target: 0, opp: 0 };
  let met = 0;
  for (const m of members) if (m.group) { c[m.group] += 1; met += 1; }
  if (!met) return 'left';
  if (c.our > c.target && c.our > c.opp) return 'our';
  if (c.opp > c.our && c.opp > c.target) return 'opp';
  return 'target';
}

export interface House { house: string; voters: Voter[]; size: number; met: number; colour: HouseColour; head: Voter }
/** spec house-size O1b: each voter's house — the real number, or NA-xx for a family without one (English names compared). */
export const voterHouseKeys = (voters: Voter[]) =>
  houseKeys(voters.map((v) => ({ id: v.id, booth: v.booth, sno: v.sno, house: v.house, section: v.ward, name: v.nameEn ?? v.name, relative: v.relativeEn ?? v.relative })));
/** `keys` must come from the whole booth (NA numbering is per booth); default = worked out from `voters`. */
export function houseList(voters: Voter[], keys: Map<string, string> = voterHouseKeys(voters)): House[] {
  const by = new Map<string, Voter[]>();
  for (const v of voters) {
    const k = keys.get(v.id) || v.house || '—';
    const arr = by.get(k);
    if (arr) arr.push(v);
    else by.set(k, [v]);
  }
  return [...by.entries()]
    .map(([house, vs]) => {
      const members = [...vs].sort((a, b) => a.sno - b.sno);
      return { house, voters: members, size: members.length, met: members.filter((m) => m.group).length, colour: houseColour(members), head: members[0] };
    })
    .sort((a, b) => houseKey(a.house) - houseKey(b.house) || a.house.localeCompare(b.house));
}
/** spec house-phone H1: at least one voter in the house has a phone number (same rule as the server's houses_with_mobile). */
export const housePhone = (h: Pick<House, 'voters'>) => h.voters.some((v) => !!v.mobile);

/** spec house-size V1: voter id → size band of their house (from the whole booth list). */
export function houseSizeOf(voters: Voter[]): Map<string, HouseBand> {
  const out = new Map<string, HouseBand>();
  for (const h of houseList(voters)) for (const v of h.voters) out.set(v.id, houseBand(h.size));
  return out;
}
export const houseBandCounts = (houses: House[]) => bandCounts(houses.map((h) => h.size));
/** spec trend-meetings-places A7: voters living in houses of each size band. */
export function houseBandVoters(houses: House[]): Record<HouseBand, number> {
  const c = { xl: 0, l: 0, m: 0, s: 0 };
  for (const h of houses) if (h.size > 0) c[houseBand(h.size)] += h.size;
  return c;
}
/** A7: "% of voters" for a band: voters in it ÷ all voters of the place (whole number; '' when no voters). */
export const bandVoterPct = (voters: number, total: number) => (total ? `${Math.round((voters / total) * 100)}%` : '');

/** spec house-list H2: 'sno' = houses in the order of their first voter's serial number (follows the roll; default). */
export type HouseSort = 'sno' | 'house' | 'most' | 'left';
export function sortHouses(list: House[], s: HouseSort): House[] {
  const out = [...list];
  if (s === 'sno') out.sort((a, b) => a.head.sno - b.head.sno);
  else if (s === 'most') out.sort((a, b) => b.size - a.size);
  else if (s === 'left') out.sort((a, b) => b.size - b.met - (a.size - a.met));
  return out;
}

/** spec house-list H1: a heading per house number, then its voters (serial order) as normal voter rows. */
export type HouseItem = { kind: 'band'; key: string; house: string; count: number } | { kind: 'voter'; key: string; voter: Voter };
export function houseSections(houses: House[]): HouseItem[] {
  const out: HouseItem[] = [];
  for (const h of houses) {
    out.push({ kind: 'band', key: `h-${h.house}`, house: h.house, count: h.size });
    for (const v of h.voters) out.push({ kind: 'voter', key: v.id, voter: v });
  }
  return out;
}

// ---------- Volunteer: shortcut numbers ----------
export type ShortcutKey =
  | 'all' | 'our' | 'target' | 'opp' | 'none' | 'withPhone' | 'noPhone' | 'phoneAdded' | 'ourWithPhone' | 'targetWithPhone' | 'oppWithPhone' | 'a1' | 'a2' | 'a3' | 'a4' | 'men' | 'women'
  | 'help' | 'moved' | 'died' | 'notFound' | 'houses' | 'ourHouses' | 'targetHouses' | 'oppHouses' | 'leftHouses';
/** The filter each voter shortcut opens (house shortcuts open the Houses list instead). */
export const SHORTCUT_FILTER: Partial<Record<ShortcutKey, VoterFilters>> = {
  all: {}, our: { grp: 'our' }, target: { grp: 'target' }, opp: { grp: 'opp' }, none: { grp: 'none' },
  withPhone: { mobile: 'with' }, noPhone: { mobile: 'without' }, phoneAdded: { mobile: 'added' }, ourWithPhone: { grp: 'our', mobile: 'with' },
  // spec phones-meetings-search A1
  targetWithPhone: { grp: 'target', mobile: 'with' }, oppWithPhone: { grp: 'opp', mobile: 'with' },
  a1: { age: 'a1' }, a2: { age: 'a2' }, a3: { age: 'a3' }, a4: { age: 'a4' }, men: { sex: 'M' }, women: { sex: 'F' },
  help: { help: 'yes' }, moved: { res: 'moved' }, died: { res: 'died' }, notFound: { res: 'not_found' },
};
export const HOUSE_SHORTCUT: Partial<Record<ShortcutKey, HouseColour | 'all'>> = {
  houses: 'all', ourHouses: 'our', targetHouses: 'target', oppHouses: 'opp', leftHouses: 'left',
};
export function shortcutCounts(voters: Voter[]): Record<ShortcutKey, number> {
  const out = {} as Record<ShortcutKey, number>;
  for (const [k, f] of Object.entries(SHORTCUT_FILTER) as [ShortcutKey, VoterFilters][]) out[k] = voters.filter((v) => matchVoter(v, f)).length;
  const hs = houseList(voters);
  out.houses = hs.length;
  out.ourHouses = hs.filter((h) => h.colour === 'our').length;
  out.targetHouses = hs.filter((h) => h.colour === 'target').length;
  out.oppHouses = hs.filter((h) => h.colour === 'opp').length;
  out.leftHouses = hs.filter((h) => h.colour === 'left').length;
  return out;
}

// ---------- Admin numbers ----------
export interface BoothStatRow {
  no: number; name: string; area: string | null; zoneId: string | null; zone: string | null; lat: number | null; lng: number | null;
  /** spec block-ac50-meta K1 (absent from an older server). */
  areaLocal?: string | null; block?: string | null; blockLocal?: string | null;
  total: number; met: number; our: number; target: number; opp: number; moved: number;
  withMobile: number; ourMobile: number; targetMobile: number; oppMobile: number;
  /** spec dec06-fixes I9 (older servers leave it out) */ phonesAdded?: number;
  houses: number; housesVisited: number; housesWithMobile: number; ourHouses: number; targetHouses: number; oppHouses: number;
  /** spec house-size B1 (absent from an older server). */
  housesXl?: number; housesL?: number; housesM?: number; housesS?: number;
  /** spec trend-meetings-places B4 (absent from an older server). */
  houseVotersXl?: number; houseVotersL?: number; houseVotersM?: number; houseVotersS?: number;
  firstTime: number; young: number; mid: number; senior: number; male: number; female: number; third: number; helpNeeded: number;
  voted: number; ourVoted: number; targetVoted: number; oppVoted: number; helpVoted: number; died: number; notFound: number;
  volunteers: number; metToday: number; lastMargin: number | null;
  /** spec dec06-fixes I11: the booth's volunteers (membership ids), to count each person once over several booths. */
  volIds?: string[];
  /** spec dash-menu-text D2: the Map's Strong / Moderate / Weak (absent from an older server). */
  strength?: 'S' | 'M' | 'W' | null;
}
export type StatTotals = Omit<BoothStatRow, 'no' | 'name' | 'area' | 'areaLocal' | 'block' | 'blockLocal' | 'zoneId' | 'zone' | 'lat' | 'lng' | 'lastMargin' | 'strength' | 'volIds'> & { lastMargin: number; booths: number };

const NUM_KEYS = ['total', 'met', 'our', 'target', 'opp', 'moved', 'phonesAdded', 'withMobile', 'ourMobile', 'targetMobile', 'oppMobile', 'houses', 'housesVisited',
  'housesWithMobile', 'ourHouses', 'targetHouses', 'oppHouses', 'housesXl', 'housesL', 'housesM', 'housesS', 'houseVotersXl', 'houseVotersL', 'houseVotersM', 'houseVotersS', 'firstTime', 'young', 'mid', 'senior', 'male', 'female', 'third', 'helpNeeded',
  'voted', 'ourVoted', 'targetVoted', 'oppVoted', 'helpVoted', 'died', 'notFound', 'volunteers', 'metToday'] as const;

export function sumStats(rows: BoothStatRow[]): StatTotals {
  const t = { booths: rows.length, lastMargin: 0 } as StatTotals;
  for (const k of NUM_KEYS) (t as Record<string, number>)[k] = 0;
  for (const r of rows) {
    for (const k of NUM_KEYS) (t as Record<string, number>)[k] += r[k] ?? 0;
    t.lastMargin += r.lastMargin ?? 0;
  }
  // spec dec06-fixes I11: a volunteer with several booths is one person (was: added once per booth).
  if (rows.some((r) => Array.isArray(r.volIds))) t.volunteers = new Set(rows.flatMap((r) => r.volIds ?? [])).size;
  return t;
}

/** A booth's (or one section's) numbers worked out from its voter list, same rules as the volunteer's numbers.
 *  spec house-phone H3: houses with a phone and Swing / Opposition with a phone are counted here too (were always 0). */
export function boothTotals(vs: Voter[], row?: Pick<BoothStatRow, 'volunteers' | 'metToday' | 'lastMargin'>): StatTotals {
  const c = shortcutCounts(vs);
  const hl = houseList(vs);
  const hb = houseBandCounts(hl); // spec house-size A2
  const hv = houseBandVoters(hl); // spec trend-meetings-places A7
  const met = vs.filter((v) => v.group).length;
  const voted = vs.filter((v) => v.votedAt);
  const g = (x: string) => voted.filter((v) => v.group === x).length;
  return {
    booths: 1, total: vs.length, met, our: c.our, target: c.target, opp: c.opp, moved: c.moved, withMobile: c.withPhone, phonesAdded: c.phoneAdded, ourMobile: c.ourWithPhone,
    targetMobile: c.targetWithPhone, oppMobile: c.oppWithPhone, houses: c.houses, housesVisited: c.houses - c.leftHouses, housesWithMobile: hl.filter((h) => housePhone(h)).length,
    ourHouses: c.ourHouses, targetHouses: c.targetHouses,
    oppHouses: c.oppHouses, housesXl: hb.xl, housesL: hb.l, housesM: hb.m, housesS: hb.s,
    houseVotersXl: hv.xl, houseVotersL: hv.l, houseVotersM: hv.m, houseVotersS: hv.s, firstTime: c.a1, young: c.a2, mid: c.a3, senior: c.a4, male: c.men, female: c.women, third: vs.filter((v) => v.gender === 'T').length,
    helpNeeded: c.help, voted: voted.length, ourVoted: g('our'), targetVoted: g('target'), oppVoted: g('opp'), helpVoted: voted.filter((v) => v.needsHelp).length,
    died: c.died, notFound: c.notFound, volunteers: row?.volunteers ?? 0, metToday: row?.metToday ?? 0, lastMargin: row?.lastMargin ?? 0,
  };
}

/** Who leads a booth: ours − opposition beyond 5 % of its voters; otherwise a close fight (shown as Swing colour). */
export function leadOf(r: Pick<BoothStatRow, 'our' | 'opp' | 'total'>): GroupCode {
  const d = r.our - r.opp;
  if (d > r.total * 0.05) return 'our';
  if (d < -r.total * 0.05) return 'opp';
  return 'target';
}

export type MetricGroup = 'poll' | 'voters' | 'houses' | 'houseSize' | 'phones' | 'age' | 'gender' | 'living' | 'team' | 'last';
export type MetricKind = 'voter' | 'house' | 'team' | 'pct' | 'last';
export interface Metric {
  key: string;
  group: MetricGroup;
  kind: MetricKind;
  icon: string;
  tone?: GroupCode | 'grey';
  /** Voter list filter this number opens (kind voter). */
  filter?: VoterFilters;
  value: (r: BoothStatRow | StatTotals) => number;
}
const m = (key: string, group: MetricGroup, kind: MetricKind, icon: string, value: Metric['value'], filter?: VoterFilters, tone?: Metric['tone']): Metric =>
  ({ key, group, kind, icon, value, filter, tone });
export const METRICS: Metric[] = [
  m('voted', 'poll', 'voter', 'checkbox', (r) => r.voted, { voted: 'yes' }),
  m('ourNotVoted', 'poll', 'voter', 'thumbs-up', (r) => r.our - r.ourVoted, { grp: 'our', voted: 'no' }, 'our'),
  m('targetNotVoted', 'poll', 'voter', 'swap-horizontal', (r) => r.target - r.targetVoted, { grp: 'target', voted: 'no' }, 'target'),
  m('oppNotVoted', 'poll', 'voter', 'thumbs-down', (r) => r.opp - r.oppVoted, { grp: 'opp', voted: 'no' }, 'opp'),
  m('helpNotVoted', 'poll', 'voter', 'accessibility', (r) => r.helpNeeded - r.helpVoted, { help: 'yes', voted: 'no' }),
  m('total', 'voters', 'voter', 'people', (r) => r.total, {}),
  m('our', 'voters', 'voter', 'thumbs-up', (r) => r.our, { grp: 'our' }, 'our'),
  m('target', 'voters', 'voter', 'swap-horizontal', (r) => r.target, { grp: 'target' }, 'target'),
  m('opp', 'voters', 'voter', 'thumbs-down', (r) => r.opp, { grp: 'opp' }, 'opp'),
  m('notMet', 'voters', 'voter', 'help-circle', (r) => r.total - r.met, { grp: 'none' }, 'grey'),
  m('metPct', 'voters', 'pct', 'checkmark-circle', (r) => (r.total ? Math.round((r.met / r.total) * 100) : 0)),
  m('houses', 'houses', 'house', 'home', (r) => r.houses),
  m('ourHouses', 'houses', 'house', 'home', (r) => r.ourHouses, undefined, 'our'),
  m('targetHouses', 'houses', 'house', 'home', (r) => r.targetHouses, undefined, 'target'),
  m('oppHouses', 'houses', 'house', 'home', (r) => r.oppHouses, undefined, 'opp'),
  m('leftHouses', 'houses', 'house', 'enter-outline', (r) => r.houses - r.housesVisited, undefined, 'grey'),
  // spec house-phone H1: a house has a phone when at least one voter in it has a number (roll or added).
  m('housesMobile', 'houses', 'house', 'call', (r) => r.housesWithMobile),
  m('housesNoMobile', 'houses', 'house', 'call-outline', (r) => r.houses - r.housesWithMobile, undefined, 'grey'),
  // spec house-size A1: houses by how many voters live in them
  m('housesXl', 'houseSize', 'house', 'business', (r) => r.housesXl ?? 0),
  m('housesL', 'houseSize', 'house', 'home', (r) => r.housesL ?? 0),
  m('housesM', 'houseSize', 'house', 'home-outline', (r) => r.housesM ?? 0),
  m('housesS', 'houseSize', 'house', 'person', (r) => r.housesS ?? 0),
  m('withMobile', 'phones', 'voter', 'call', (r) => r.withMobile, { mobile: 'with' }),
  m('withoutMobile', 'phones', 'voter', 'call-outline', (r) => r.total - r.withMobile, { mobile: 'without' }, 'grey'),
  // spec dec06-fixes I9: numbers the team collected
  m('phonesAdded', 'phones', 'voter', 'person-add', (r) => r.phonesAdded ?? 0, { mobile: 'added' }),
  m('ourMobile', 'phones', 'voter', 'call', (r) => r.ourMobile, { grp: 'our', mobile: 'with' }, 'our'),
  // spec phones-meetings-search A1: Swing and Opposition with mobile too
  m('targetMobile', 'phones', 'voter', 'call', (r) => r.targetMobile, { grp: 'target', mobile: 'with' }, 'target'),
  m('oppMobile', 'phones', 'voter', 'call', (r) => r.oppMobile, { grp: 'opp', mobile: 'with' }, 'opp'),
  // spec admin-fixes-r1 A6: Needs help to vote and Migrants sit with the voter groups.
  m('helpNeeded', 'voters', 'voter', 'accessibility', (r) => r.helpNeeded, { help: 'yes' }),
  m('moved', 'voters', 'voter', 'walk', (r) => r.moved, { res: 'moved' }, 'grey'),
  // spec admin-fixes-r1 A7: "People" split into Age wise and Gender wise.
  m('firstTime', 'age', 'voter', 'star', (r) => r.firstTime, { age: 'a1' }),
  m('young', 'age', 'voter', 'person', (r) => r.young, { age: 'a2' }),
  m('mid', 'age', 'voter', 'person', (r) => r.mid, { age: 'a3' }),
  m('senior', 'age', 'voter', 'person', (r) => r.senior, { age: 'a4' }),
  m('male', 'gender', 'voter', 'man', (r) => r.male, { sex: 'M' }),
  m('female', 'gender', 'voter', 'woman', (r) => r.female, { sex: 'F' }),
  m('third', 'gender', 'voter', 'person', (r) => r.third, { sex: 'T' }),
  m('died', 'living', 'voter', 'person-remove', (r) => r.died, { res: 'died' }, 'grey'),
  m('notFound', 'living', 'voter', 'help-buoy', (r) => r.notFound, { res: 'not_found' }, 'grey'),
  m('volunteers', 'team', 'team', 'people-circle', (r) => r.volunteers),
  m('metToday', 'team', 'team', 'today', (r) => r.metToday),
  m('lastMargin', 'last', 'last', 'trending-up', (r) => r.lastMargin ?? 0),
];
export const metricOf = (k: string) => METRICS.find((x) => x.key === k);
/** spec house-size A1: the size band a "Houses by size" metric stands for. */
export const BAND_OF_METRIC: Record<string, HouseBand> = { housesXl: 'xl', housesL: 'l', housesM: 'm', housesS: 's' };
/** spec trend-meetings-places A7: voters in the houses of a band metric (undefined for other metrics). */
export const BAND_VOTERS: Record<string, (r: BoothStatRow | StatTotals) => number> = {
  housesXl: (r) => r.houseVotersXl ?? 0, housesL: (r) => r.houseVotersL ?? 0, housesM: (r) => r.houseVotersM ?? 0, housesS: (r) => r.houseVotersS ?? 0,
};
export const GROUP_ORDER: MetricGroup[] = ['poll', 'voters', 'houses', 'houseSize', 'phones', 'age', 'gender', 'living', 'team', 'last'];
/** spec admin-fixes-r1 A8: the shortcut groups of the Dashboard and place pages (no Polling day group there). */
// spec dash-menu-text D3: "Not living here" stays in Reports only.
export const DASH_GROUPS: MetricGroup[] = GROUP_ORDER.filter((g) => g !== 'poll' && g !== 'last' && g !== 'living');

/** spec admin-fixes-r1 A10: Complete data opens with the first 10 booths of the place; at most 25 in one table. */
export const MATRIX_MAX = 25;
export const defaultMatrixBooths = (nos: number[]) => nos.slice(0, 10);

export type MatrixRow = { kind: 'group'; group: MetricGroup } | { kind: 'metric'; metric: Metric };
/** Complete-data rows: groups the admin hid are dropped; a search keeps the numbers whose name contains it. */
export function matrixRows(hidden: Partial<Record<MetricGroup, boolean>>, q: string, label: (k: string) => string = (k) => k, poll = true): MatrixRow[] {
  const s = q.trim().toLowerCase();
  const out: MatrixRow[] = [];
  for (const g of GROUP_ORDER) {
    if (hidden[g] || (g === 'poll' && !poll)) continue;
    const ms = METRICS.filter((x) => x.group === g && (!s || label(`em.m.${x.key}`).toLowerCase().includes(s)));
    if (!ms.length) continue;
    out.push({ kind: 'group', group: g });
    for (const metric of ms) out.push({ kind: 'metric', metric });
  }
  return out;
}

export type BoothSort = 'high' | 'low' | 'no';
export function sortBooths(rows: BoothStatRow[], metric: Metric, s: BoothSort): BoothStatRow[] {
  const out = [...rows];
  if (s === 'no') out.sort((a, b) => a.no - b.no);
  else if (s === 'low') out.sort((a, b) => metric.value(a) - metric.value(b) || a.no - b.no);
  else out.sort((a, b) => metric.value(b) - metric.value(a) || a.no - b.no);
  return out;
}

/** spec dash-menu-text D2: + vol (volunteers assigned) and str (Map strength). */
export interface BoothFilters { lead?: GroupCode; cov?: 'low' | 'high'; team?: 'none' | 'some'; vol?: 'with' | 'none'; str?: 'S' | 'M' | 'W' }
export function matchBooth(r: BoothStatRow, f: BoothFilters): boolean {
  if (f.lead && leadOf(r) !== f.lead) return false;
  const pct = r.total ? (r.met / r.total) * 100 : 0;
  if (f.cov === 'low' && pct >= 50) return false;
  if (f.cov === 'high' && pct < 50) return false;
  if (f.team === 'none' && r.metToday > 0) return false;
  if (f.team === 'some' && r.metToday === 0) return false;
  if (f.vol === 'with' && !(r.volunteers > 0)) return false;
  if (f.vol === 'none' && r.volunteers > 0) return false;
  if (f.str && (r.strength ?? 'M') !== f.str) return false;
  return true;
}

/** spec message-one-page N1: "Needs you today" — booths where nobody went out today + quiet volunteers. */
export function needsCount(rows: Pick<BoothStatRow, 'metToday'>[], quiet: number) {
  const nobody = rows.filter((r) => r.metToday === 0).length;
  return { nobody, quiet, total: nobody + quiet };
}

/** spec dash-menu-text D2: the dashboard's Booths tiles (booths with / without a volunteer, by strength). */
export function boothTiles(rows: BoothStatRow[]): { withVol: number; noVol: number; S: number; M: number; W: number } {
  const t = { withVol: 0, noVol: 0, S: 0, M: 0, W: 0 };
  for (const r of rows) {
    if (r.volunteers > 0) t.withVol++; else t.noVol++;
    t[r.strength ?? 'M']++;
  }
  return t;
}

/** The last 14 days (oldest first) as YYYY-MM-DD, for the daily work charts. */
export function last14Days(now = Date.now()): string[] {
  return Array.from({ length: 14 }, (_, i) => new Date(now - (13 - i) * 86_400_000).toISOString().slice(0, 10));
}

/** spec booth-issues-events-colours V2: a house in a drop-down = number + voter count; never a family / voter name. */
/** spec house-size O1b: "House 12", but an NA family group shows as just "NA-03". */
export const houseLabel = (t: TFunction, no: string) => (/^NA-\d+$/.test(no) ? no : t('easy.houseNo', { no }));
export function houseOption(t: TFunction, h: { house: string; size: number }) {
  return { title: houseLabel(t, h.house), subtitle: t('easy.nVoters', { n: h.size }) };
}
