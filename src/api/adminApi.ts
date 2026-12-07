/** Admin + super-admin API (backend-v2). Types mirror the server responses. */
import { http } from './http';
import type { MeInfo, MembershipInfo } from '@/stores/session';

export interface Totals {
  total: number; met: number; our: number; target: number; opp: number; moved: number;
  withMobile: number; ourMobile: number; targetMobile: number; oppMobile: number;
  houses: number; housesVisited: number; housesWithMobile: number; ourHouses: number; targetHouses: number; oppHouses: number;
  firstTime: number; young: number; mid: number; senior: number; male: number; female: number; third: number;
  helpNeeded: number; voted: number; ourVoted: number; targetVoted: number; oppVoted: number; helpVoted: number;
}

export interface Dashboard {
  /** spec map-trend Y1, Q1 */
  yesterday?: { met: number; metChange: number | null; ours: number; oursChange: number | null; bestBooth: number | null };
  quiet?: { userId: string; name: string; booths: number[]; days: number | null }[];
  scope: { zone: string | null; booth: number | null; acNo: number; acName: string };
  visitedToday: number;
  totals: Totals;
  pollingStations: { total: number; strong: number; moderate: number; weak: number; withWorker: number; withoutWorker: number };
  charts: {
    groups: { our: number; target: number; opp: number; notMet: number };
    ages: { firstTime: number; young: number; mid: number; senior: number };
    strength: { S: number; M: number; W: number };
    houses: { our: number; target: number; opp: number; notVisited: number };
    zones: { id: string; name: string; booths: number; total: number; met: number; pct: number }[];
    trend: { day: string; contacted: number }[];
  };
  topWorkers: { userId: string; name: string; contacted: number; today: number }[];
}

export interface BoothRow { no: number; name: string; zone: string | null; area?: string | null; block?: string | null; village?: string | null; strength: 'S' | 'M' | 'W'; strengthSource?: 'admin' | 'auto'; workers: number; total: number; met: number; houses: number; housesVisited: number; withMobile: number; our: number; target: number; opp: number }
export interface SurnameCounts { total: number; met: number; our: number; target: number; opp: number }
/** spec surnames-places B1: + No surname row and the place lists for the picker. */
export interface Surnames { voters: number; surnames: (SurnameCounts & { surname: string })[]; noSurname?: SurnameCounts | null; places?: TrendPlaces }
export type SurnameKind = 'zone' | 'block' | 'area' | 'booth';
export interface SurnamePlace { kind?: SurnameKind; keys?: string[] }
export interface SurnameBooths { surname: string | null; total: number; booths: { no: number; name: string; total: number; met: number; our: number }[] }
export interface Zones {
  maxZones: number; zoneCount: number; zones: { id: string; number: number; name: string; booths: number[]; total: number; met: number }[]; unassigned: number[];
  /** spec zones-easy Z3: every booth for the tick list. */
  allBooths: { no: number; name: string; village: string | null; zoneId: string | null }[];
}
/** spec volunteer-summary: time range of the summary. */
export type SummaryRange = 'today' | '7d' | '30d' | 'all';
export interface SummaryWork { voters: number; houses: number; our: number; target: number; opp: number; phones: number; moved: number; died: number; notFound: number; needsHelp: number; lastActiveAt: string | null }
export interface SummaryTask { id: string; name: string; startsOn: string; endsOn: string; status: 'not_started' | 'ongoing' | 'completed'; daysLeft: number; target: number; done: number; pct: number }
export interface VolunteerSummary {
  membershipId: string; name: string; mobile: string; role: 'admin' | 'volunteer'; booths: number[]; paused: boolean;
  joinedAt: string; lastSyncAt: string | null; unsent: number; lastMessagedAt: string | null; range: SummaryRange;
  work: SummaryWork;
  daily: { day: string; voters: number }[];
  boothCoverage: { no: number; met: number; total: number }[];
  tasks: { on: boolean; items: SummaryTask[]; target: number; done: number; pct: number };
  issues: { open: number; inProgress: number; resolved: number };
  rank: { position: number; of: number } | null;
  pollDay: { marked: number; left: number; stillAway: number; locationOff: number } | null;
}
export interface TeamMember { membershipId: string; userId: string; name: string; mobile: string; epic: string | null; role: 'admin' | 'volunteer'; status: string; requestedAt: string; rejectReason: string | null; booths: number[]; contactedToday: number; contactedTotal: number; lastSyncAt?: string | null; unsent?: number; paused?: boolean; pausedBy?: 'admin' | 'super_admin' | null }
export interface Drive { id: string; kind: string; name: string; startsOn: string; endsOn: string; scope: string; scopeKind?: string; scopeNames?: string[]; status: 'not_started' | 'ongoing' | 'completed'; daysLeft: number; targeted: number; completed: number; pct: number; byZone: { zone: string; targeted: number; completed: number; pct: number }[];
  /** spec dec06-fixes I1 */ byBooth?: import('@/features/tasks/drill').BoothProgress[];
  /** spec task-visits V3 */ mode?: 'visits' | 'contacts'; byVolunteer?: { userId: string; name: string; visits: number }[] }
export interface Poll { total: number; voted: number; pct: number; notVoted: { our: number; target: number; opp: number }; helpPending: number; zones: { name: string; total: number; voted: number; pct: number }[]; booths: { no: number; name: string; total: number; voted: number; pct: number; ourNotVoted: number; helpPending: number }[] }
export interface MapBooth {
  no: number; name: string; lat: number | null; lng: number | null; total: number; met: number; our: number; target: number; opp: number; strength: string; zone: string | null; pct: number;
  /** spec booth-map: volunteers, first volunteer to call, last-result group (S won by 100+, M close, W lost by 100+, null no result). */
  strengthSource?: 'admin' | 'auto'; workers: number; contact: { name: string; mobile: string | null } | null; result: 'S' | 'M' | 'W' | null;
  /** spec map-results M3: last election for this team's party. */
  last: { year: number; party: string; ours: number; oursVotes: number; rival: string | null; rivalPct: number; rivalVotes: number; margin: number } | null;
  /** spec trend-meetings-places B5: completed meetings set for this booth. */
  meetingsDone?: number;
  /** spec phones-meetings-search A2: upcoming booth meetings (absent from an older server). */
  meetingsNext?: number;
}

const m = (mid: string) => `/v1/m/${mid}`;
/** spec surnames-places: kind + repeated keys (+ extra params). */
const placeQs = (f: SurnamePlace, extra: Record<string, string> = {}) => {
  const parts = [...Object.entries(extra).map(([k, v]) => `${k}=${encodeURIComponent(v)}`),
    ...(f.kind && f.keys?.length ? [`kind=${f.kind}`, ...f.keys.map((k) => `keys=${encodeURIComponent(k)}`)] : [])];
  return parts.length ? `?${parts.join('&')}` : '';
};
const qs = (o: Record<string, string | number | undefined>) => {
  const p = Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
  return p.length ? `?${p.join('&')}` : '';
};

/** spec easy-redesign B2: every counter per booth + the 14-day work per booth. */
export interface BoothStats { booths: import('@/features/easy/logic').BoothStatRow[]; days: { booth: number; day: string; contacted: number }[] }
export interface TeamAccess { paused: boolean; deny: ('mark' | 'phones' | 'addPhone' | 'poll')[] }

export const adminApi = {
  /** spec admin-fixes-r1 B1: any voter of the assembly by EPIC, or name + address (house / locality) + age ±2. */
  searchVoters: (mid: string, f: { epic?: string; name?: string; address?: string; age?: number; mobile?: string }) =>
    http.get<{ items: (import('./types').Voter & { close?: boolean; readOnly?: boolean })[]; more: boolean }>(`${m(mid)}/search${qs(f)}`), // close: A8 spelling match
  boothStats: (mid: string, f: { zone?: string; area?: string; block?: string; booth?: number } = {}) => http.get<BoothStats>(`${m(mid)}/booth-stats${qs(f)}`),

  /** spec onboarding-branding OB8: the team's Home banner (admin). */
  uploadBanner: (mid: string, form: FormData) => http.form<{ url: string }>(`/v1/m/${mid}/banner`, form),
  removeBanner: (mid: string) => http.del<{ ok: boolean }>(`/v1/m/${mid}/banner`),
  /** spec leader-photo LP2: the team's one leader (candidate) photo, any team admin. */
  uploadLeaderPhoto: (mid: string, form: FormData) => http.form<{ url: string }>(`/v1/m/${mid}/leader-photo`, form),
  removeLeaderPhoto: (mid: string) => http.del<{ ok: boolean }>(`/v1/m/${mid}/leader-photo`),
  dashboard: (mid: string, f: { zone?: string; booth?: number } = {}) => http.get<Dashboard>(`${m(mid)}/dashboard${qs(f)}`),
  boothTable: (mid: string, zone?: string) => http.get<BoothRow[]>(`${m(mid)}/booth-table${qs({ zone })}`),
  setStrength: (mid: string, no: number, strength: 'S' | 'M' | 'W') => http.put(`${m(mid)}/booths/${no}/strength`, { strength }),
  /** spec real-demo-data B3: back to the worked-out strength. */
  resetStrength: (mid: string, no: number) => http.del(`${m(mid)}/booths/${no}/strength`),
  zones: (mid: string) => http.get<Zones>(`${m(mid)}/zones`),
  /** spec usability-r2 A2: surnames of the assembly (optionally one zone or booth). */
  surnames: (mid: string, f: SurnamePlace = {}) => http.get<Surnames>(`${m(mid)}/surnames${placeQs(f)}`),
  /** spec surnames-places A3: one surname (null = No surname) booth by booth inside the place. */
  surnameBooths: (mid: string, surname: string | null, f: SurnamePlace = {}) =>
    http.get<SurnameBooths>(`${m(mid)}/surnames/booths${placeQs(f, surname === null ? { none: '1' } : { surname })}`),
  setZoneCount: (mid: string, count: number) => http.put<{ zoneCount: number }>(`${m(mid)}/zones/count`, { count }),
  renameZone: (mid: string, id: string, name: string) => http.patch(`${m(mid)}/zones/${id}`, { name }),
  moveBooths: (mid: string, booths: number[], zoneId: string | null) => http.put(`${m(mid)}/zones/booths`, { booths, zoneId }),
  /** spec zones-easy Z1/Z2. */
  splitZones: (mid: string, count: number) => http.post<{ zoneCount: number }>(`${m(mid)}/zones/split`, { count }),
  deleteZone: (mid: string, id: string) => http.del<{ zoneCount: number }>(`${m(mid)}/zones/${id}`),
  team: (mid: string, status: 'pending' | 'approved' | 'rejected', q?: string) => http.get<TeamMember[]>(`${m(mid)}/team${qs({ status, q })}`),
  /** spec assembly-boundary B2: the team's own assembly outline (404 no_boundary when none is loaded). */
  boundary: (mid: string) => http.get<{ acNo: number; name: string | null; geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: unknown } }>(`${m(mid)}/boundary`),
  approve: (mid: string, membershipId: string, booths: number[]) => http.post(`${m(mid)}/team/${membershipId}/approve`, { booths }),
  // spec admin-booths: a volunteer's booths, open tasks (AB12) and unsent changes (AB3); change them (AB16: with `before`)
  boothInfo: (mid: string, membershipId: string) => http.get<VolunteerBoothInfo>(`${m(mid)}/team/${membershipId}/booths`),
  setBooths: (mid: string, membershipId: string, booths: number[], before: number[]) =>
    http.put<{ booths: number[]; added: number[]; removed: number[] }>(`${m(mid)}/team/${membershipId}/booths`, { booths, before }),
  /** spec volunteer-summary B1: what one team member has done (counts only). */
  volunteerSummary: (mid: string, membershipId: string, range: SummaryRange) =>
    http.get<VolunteerSummary>(`${m(mid)}/team/${membershipId}/summary${qs({ range })}`),
  /** spec disable-volunteer D1: disable / enable a volunteer of this team. */
  setPaused: (mid: string, membershipId: string, paused: boolean) =>
    http.patch<{ paused: boolean; pausedBy: 'admin' | 'super_admin' | null }>(`${m(mid)}/team/${membershipId}/access`, { paused }),
  reject: (mid: string, membershipId: string, reason: string) => http.post(`${m(mid)}/team/${membershipId}/reject`, { reason }),
  newJoinCode: (mid: string) => http.post<{ code: string }>(`${m(mid)}/join-code`),
  /** spec booth-issues-events-colours A4/B1: the team's fixed code (null = none kept yet). */
  joinCode: (mid: string) => http.get<{ code: string | null; exists: boolean }>(`${m(mid)}/join-code`),
  adoptJoinCode: (mid: string, code: string) => http.put<{ code: string }>(`${m(mid)}/join-code`, { code }),
  drives: (mid: string) => http.get<Drive[]>(`${m(mid)}/drives`),
  /** spec drive-places D1/D3: whole assembly or several zones / blocks / areas / booths; booths already in a running task of this type are left out. */
  createDrive: (mid: string, d: { kind: string; customName?: string; startsOn: string; endsOn: string; scope: 'all' | 'zones' | 'blocks' | 'areas' | 'booths'; zoneIds?: string[]; blocks?: string[]; areas?: string[]; booths?: number[] }) =>
    http.post<{ id: string; leftOut: number[]; booths: number }>(`${m(mid)}/drives`, d),
  /** spec drive-places D1: the place lists for the task form. */
  places: (mid: string) => http.get<TrendPlaces>(`${m(mid)}/places`),
  /** spec drive-places D3: booths a running task of this type already covers for these dates. */
  coveredBooths: (mid: string, q: { kind: string; customName?: string; startsOn: string; endsOn: string }) =>
    http.get<{ booths: { no: number; task: string; endsOn: string }[] }>(`${m(mid)}/drives/covered${qs(q)}`),
  deleteDrive: (mid: string, id: string) => http.del(`${m(mid)}/drives/${id}`),
  poll: (mid: string) => http.get<Poll>(`${m(mid)}/poll`),
  map: (mid: string) => http.get<MapBooth[]>(`${m(mid)}/map`),
  /** C9 vote trace (own party, own AC). */
  trace: (mid: string, q: { epic?: string; booth?: number; sno?: number }) => http.get<Trace>(`${m(mid)}/trace${qs(q)}`),
  // Polling day (spec polling-day A1, A2, S2)
  polling: (mid: string) => http.get<PollingPage>(`${m(mid)}/polling`),
  /** spec flow-fixes P1: polling day: any voter of the assembly by EPIC, or booth + S.No. */
  /** spec admin-views P1: one box — EPIC, name or S.No — over the whole assembly (first 50). */
  pollFind: (mid: string, q: string) => http.get<{ items: PollFound[] }>(`${m(mid)}/polling/find?q=${encodeURIComponent(q)}`),
  pollingAlerts: (mid: string) => http.get<{ items: PdAlert[]; unseen: number }>(`${m(mid)}/polling/alerts`),
  pollingSeen: (mid: string) => http.post(`${m(mid)}/polling/alerts/seen`),
  setBoothLocation: (mid: string, no: number, lat: number, lng: number) => http.put(`${m(mid)}/booths/${no}/location`, { lat, lng }),
  /** spec bilingual-roll U6/U9 */
  roll: (mid: string) => http.get<RollInfo>(`${m(mid)}/roll`),
  /** spec map-trend T3–T5, W1, Q1 */
  /** spec trend-multi T2: `keys` = several places of one kind, one combined result. */
  trend: (mid: string, { keys, ...f }: { level: TrendLevel; key?: string; keys?: string[]; party?: string; year?: number }) => {
    const base = qs(f);
    const many = (keys ?? []).map((k) => `keys=${encodeURIComponent(k)}`).join('&');
    return http.get<Trend>(`${m(mid)}/trend${base}${many ? (base ? '&' : '?') + many : ''}`);
  },
  resultsMap: (mid: string, f: { year?: number; party?: string } = {}) => http.get<ResultsMap>(`${m(mid)}/results-map${qs(f)}`),
  winPlan: (mid: string, party?: string) => http.get<WinPlan>(`${m(mid)}/win-plan${qs({ party })}`),
  remind: (mid: string, userIds: string[], template: RemindTemplate) => http.post<{ sent: number; skipped: number }>(`${m(mid)}/remind`, { userIds, template }),
};

export type TrendLevel = 'assembly' | 'zone' | 'block' | 'area' | 'booth' | 'village';
/** spec trend-meetings-places B3: what the Trend place drop-downs offer (assembly level only). */
/** spec trend-multi S3: booths carry Strong / Moderate / Weak, the same as the Map. */
export interface TrendPlace { key: string; name: string; local?: string | null; strength?: Strength | null }
export type Strength = 'S' | 'M' | 'W';
export type TrendPlaces = Record<'zones' | 'blocks' | 'areas' | 'booths', TrendPlace[]>;
export type BoothGroup = 'safe' | 'swing' | 'tough';
export type RemindTemplate = 'booth_needs_you' | 'days_left' | 'call_me';
/** A voter found on polling day (spec flow-fixes P1). Other booths carry no group, phone or notes. */
export interface PollFound { id: string; sno: number; part: number; boothName: string; name: string; nameLocal: string | null; relation: string | null; relative: string | null; age: number | null; gender: string | null; voted: boolean; own: boolean }
export interface TeamPerson { membershipId: string; userId: string; name: string; mobile: string | null; email: string | null; role: 'admin' | 'volunteer'; status: 'approved' | 'pending'; booths: number[]; paused?: boolean; deny?: TeamAccess['deny'];
  /** spec super-admin-booths SB6: what the phone reported at its last sync. */
  unsent?: number | null; lastSyncAt?: string | null }

export interface TrendYear { year: number; total: number; votes: Record<string, number>; shares: Record<string, number>; ours: number; winner: string | null; margin: number; estimated?: number }
/** spec trend-multi P1/P2: `strength` is for the selected party. */
export interface TrendChild { key: string; name: string; ours: number | null; oursVotes?: number | null; totalVotes?: number | null; swing: number | null; winner: string | null; margin: number | null; group: BoothGroup | null; strength?: Strength | null }
export interface Trend {
  acNo: number; acName: string; level: TrendLevel; key: string | null; name: string; parties: string[]; party: string | null; sample: boolean; strength?: Strength | null;
  /** spec booth-issues-events-colours A8: each party's own colour. */
  colours?: Record<string, string>;
  /** spec trend-years Y1: every year loaded, and the one shown (null = comparison) */
  allYears?: number[]; year?: number | null;
  years: TrendYear[]; swing: number | null; margin: number | null; children: TrendChild[]; closeLosses: number[];
  places?: TrendPlaces;
  /** spec trend-booths R2: whole assembly only — every booth, strength for the chosen party. */
  booths?: TrendChild[];
  group?: BoothGroup; toWin?: { needed: number; oursFound: number; toGo: number }; metPct?: number;
}
export interface ResultsMapBooth { partNo: number; name: string; lat: number | null; lng: number | null; winner: string | null; ours: number; margin: number; prevOurs: number | null; metPct: number }
export interface ResultsMap { year: number | null; years: number[]; party: string | null; parties: string[]; colours?: Record<string, string>; booths: ResultsMapBooth[]; legend: { won: number; lost: number; lostUnder50: number } }
export interface WinPlan {
  year: number | null; party: string | null; winnerVotes?: number; rivalVotes: number | null; needed: number | null; oursFound: number; toGo: number | null;
  groups: Record<BoothGroup, { booths: number[]; count: number }>; uncoveredSwing: number[];
}

export type RollKind = 'draft' | 'final' | 'supplement';
export interface RollInfo {
  kind: RollKind | null; publishedOn: string | null; appliedAt: string | null; notInRoll: number; newCount: number;
  notInRollList: { epic: string; name: string; nameLocal: string | null; booth: number; sno: number }[];
}

export type PdStatus = 'checking' | 'at_booth' | 'away' | 'location_off' | 'no_booth_location' | 'not_reporting' | 'not_shared';
export interface PdElection { id: string; name: string; kind: string; date: string; opensAt: string; closesAt: string }
export interface PdVolunteer {
  membershipId: string; name: string; mobile: string | null; booths: number[]; status: PdStatus; permission: string | null;
  distanceM: number | null; partNo: number | null; lat: number | null; lng: number | null; reportedAt: string | null;
}
export interface PdBooth { no: number; name: string; lat: number | null; lng: number | null; volunteers: number; atBooth: number }
export interface PollingPage {
  election: PdElection | null; inWindow: boolean; radiusM: number; unseen: number;
  tiles: { atBooth: number; away: number; notReporting: number; locationOff: number; notShared: number; missing: number; checking: number; sharing: number; unattendedBooths: number; boothsMissingLocation: number };
  booths: PdBooth[]; volunteers: PdVolunteer[];
}
export interface PdAlert { id: string; kind: 'left' | 'still_away' | 'returned' | 'location_off' | 'location_on'; membershipId: string; name: string; partNo: number | null; distanceM: number | null; at: string }
export interface Election extends PdElection { stateCode: string; stateName: string; acNos: number[] | null; status: 'upcoming' | 'polling' | 'done' | 'cancelled'; inWindow: boolean }
export type ElectionInput = { stateCode: string; kind: 'assembly' | 'parliament' | 'local' | 'bye'; name: string; pollDate: string; acNos: number[] | null; opensAt: string; closesAt: string };
export interface AdminBooth { no: number; name: string; locality: string | null; area?: string | null; lat: number | null; lng: number | null; source: 'upload' | 'gps' | 'edited' | null }

/** spec admin-booths AB12: open tasks the volunteer can see (parts null = whole assembly). */
export interface BoothTask { id: string; name: string; parts: number[] | null }
export interface VolunteerBoothInfo { booths: number[]; unsent: number; lastSyncAt: string | null; tasks: BoothTask[] }
export interface TraceEvent { at: string; by: string; party: string; change: Record<string, unknown>; source: string }
export interface Trace { voter: { id: string; name: string; epic: string; booth: number; sno: number; house: string | null; age: number | null; relative: string | null }; events: TraceEvent[] }

export type FeatureKey = 'map' | 'poll' | 'zones' | 'tasks' | 'slip' | 'surnames' | 'help' | 'boothGps' | 'voice' | 'reports' | 'trend' | 'addPhone' | 'residence' | 'tips' | 'issues'
  // spec feature-switches F1
  | 'meetings' | 'messages' | 'needs' | 'vsummary' | 'bell' | 'winPlan' | 'trace' | 'search' | 'places'
  | 'dashBooths' | 'dashHouses' | 'dashPhones' | 'dashAge' | 'dashGender' | 'dashTeam' | 'dashLast'
  | 'callBtn' | 'whatsapp' | 'shareSlip' | 'copyEpic' | 'houses' | 'callList' | 'langSwitch'
  // spec admin-booths D4
  | 'editBooths';
export interface Customer {
  id: string; partyName: string; stateCode: string; acNo: number; acName: string;
  appName: string | null; logoUrl: string | null; bannerUrl?: string | null; colour: string | null; candidateName: string | null; candidatePhotoUrl: string | null;
  ballotNo: number | null; slogan: string | null; message: string | null; slipShareText: string | null;
  features: Record<FeatureKey, boolean>; defaultLang: 'en' | 'hi' | 'pa' | null; languages: ('en' | 'hi' | 'pa')[];
  maxZones: number; zoneCount: number; maxVolunteers: number | null; maxAdmins: number | null;
  status: 'active' | 'paused' | 'closed'; validUntil: string | null; volunteers: number; admins: number; active: boolean;
  syncMode: 'live' | 'offline' | 'scheduled'; syncMinutes: number;
  boothRadiusM: number;
  views: ('zone' | 'area' | 'village')[];
  /** spec map-results R1: close-contest margin in votes (default 100). */
  resultMargin: number;
  /** spec easy-redesign B3: who gets each feature (missing = everyone). */
  featureWho?: Partial<Record<FeatureKey, 'all' | 'admin' | 'volunteer'>>;
}
export type CustomerPatch = Partial<Omit<Customer, 'id' | 'partyName' | 'stateCode' | 'acNo' | 'acName' | 'logoUrl' | 'bannerUrl' | 'candidatePhotoUrl' | 'zoneCount' | 'volunteers' | 'admins' | 'active' | 'features' | 'featureWho'>> & { features?: Partial<Record<FeatureKey, boolean>>; featureWho?: Partial<Record<FeatureKey, 'all' | 'admin' | 'volunteer'>> };
export type UserFilter = { q?: string; role?: 'all' | 'admin' | 'volunteer' | 'super'; status?: 'all' | 'active' | 'blocked'; customer?: string; offset?: number; limit?: number };
export interface AdminUser {
  id: string; name: string; mobile: string | null; email?: string | null; status: 'active' | 'blocked'; blockedReason: string | null; isSuperAdmin: boolean;
  memberships: { id: string; role: 'admin' | 'volunteer'; status: string; partyName: string; stateCode: string; acNo: number; acName: string; partyAcId: string; booths: number[] }[];
}

export interface Overview {
  states: { code: string; name: string; nameLocal?: string; acs: number; booths: number; voters: number }[];
  partyAcs: { id: string; partyId: string; partyName: string; stateCode: string; acNo: number; acName: string; maxZones: number; zoneCount: number; status: string; admins: number; volunteers: number; pending: number; voters: number; met: number; voted: number }[];
}
export interface RollSummary { unchanged: number; changed: number; moved: number; new: number; back: number; held: number; notInRoll: number }
export interface HeldRow { rowNo: number; epic: string; name: string; otherAc: number; decision: 'move' | 'reject' | null }
export interface ImportJob {
  id: string; ac_no: number; ac_name?: string; file_name: string; status: string; rows_total: number; rows_ok: number; rows_failed: number; message: string | null;
  created_at: string; errors?: { row: number; error: string }[]; roll_kind?: RollKind; published_on?: string | null;
  /** spec bilingual-roll U3: what applying would change */
  summary?: RollSummary | null;
  lists?: { moved: { epic: string; name: string; from: number; to: number }[]; new: { epic: string; name: string; part: number }[]; notInRoll: { epic: string; name: string; part: number }[]; held: HeldRow[] } | null;
}

export const platformApi = {
  /** spec easy-redesign B4: pause a person in a team or switch off single abilities. */
  setAccess: (membershipId: string, b: Partial<TeamAccess>) => http.patch<TeamAccess>(`/v1/admin/memberships/${membershipId}/access`, b),
  /** spec map-trend T2: past election results (super-admin only). */
  /** spec assembly-boundary B1 */
  boundaries: (state: string) => http.get<{ items: { acNo: number; name: string | null; points: number; loadedAt: string }[] }>(`/v1/admin/boundaries?state=${state}`),
  uploadBoundaries: (stateCode: string, geojson: string) => http.post<{ acs: number[] }>('/v1/admin/boundaries', { stateCode, geojson }),
  pastResults: (state: string) => http.get<{ items: { acNo: number; year: number; booths: number; sample: boolean; loadedAt: string }[] }>(`/v1/admin/past-results?state=${state}`),
  uploadPastResults: (stateCode: string, csv: string, sample: boolean) => http.post<{ rows: number; acs: number[]; years: number[]; parties: string[] }>('/v1/admin/past-results', { stateCode, csv, sample }),
  deletePastResults: (state: string, ac: number, year: number) => http.del<{ deleted: number }>(`/v1/admin/past-results?state=${state}&ac=${ac}&year=${year}`),
  overview: () => http.get<Overview>('/v1/admin/overview'),
  acs: (state: string) => http.get<{ acNo: number; name: string; nameLocal: string | null; regionalLang: 'hi' | 'pa'; booths: number; voters: number }[]>(`/v1/admin/acs?state=${state}`),
  setAc: (state: string, ac: number, p: { regionalLang?: 'hi' | 'pa'; nameLocal?: string }) => http.patch(`/v1/admin/acs/${state}/${ac}`, p),
  parties: () => http.get<{ id: string; name: string; shortName: string | null; colour: string | null; acs: number; states: string[] }[]>('/v1/admin/parties'),
  /** spec party-states A3: [] = national (every state). */
  setPartyStates: (id: string, states: string[]) => http.put<{ ok: true; states: string[] }>(`/v1/admin/parties/${id}/states`, { states }),
  addParty: (name: string, shortName: string | undefined, colour: string) => http.post<{ id: string }>('/v1/admin/parties', { name, shortName: shortName || undefined, colour }),
  setPartyColour: (id: string, colour: string) => http.patch<{ ok: boolean; colour: string }>(`/v1/admin/parties/${id}`, { colour }),
  addPartyAc: (partyId: string, stateCode: string, acNo: number, maxZones: number) => http.post<{ id: string }>('/v1/admin/party-acs', { partyId, stateCode, acNo, maxZones }),
  updatePartyAc: (id: string, p: { maxZones?: number; status?: string }) => http.patch(`/v1/admin/party-acs/${id}`, p),
  clearPartyAc: (id: string, passKey: string, confirmAcNo: number) => http.post<{ contacts: number; events: number; pollMarks: number }>(`/v1/admin/party-acs/${id}/clear`, { passKey, confirmAcNo }),
  admins: () => http.get<{ userId: string; name: string; mobile: string; partyName: string; stateCode: string; acNo: number; acName: string; partyAcId: string }[]>('/v1/admin/admins'),
  /** spec accounts-access AC12: by Google / sign-in email (a mobile only in local test mode). */
  addAdmin: (who: { email?: string; mobile?: string }, name: string, partyAcId: string) => http.post('/v1/admin/admins', { ...who, name, partyAcId }),
  /** spec admin-views S1–S3: a team's people; add a volunteer directly; change booths; remove. */
  members: (partyAcId: string) => http.get<TeamPerson[]>(`/v1/admin/customers/${partyAcId}/members`),
  addVolunteer: (who: { email?: string; mobile?: string }, name: string, partyAcId: string, booths: number[]) => http.post('/v1/admin/volunteers', { ...who, name, partyAcId, booths }),
  // spec admin-booths AB16: `before` = the list the editor started from (refused when someone changed it meanwhile)
  setMemberBooths: (partyAcId: string, membershipId: string, booths: number[], before?: number[]) => http.put(`/v1/admin/customers/${partyAcId}/members/${membershipId}/booths`, { booths, ...(before ? { before } : {}) }),
  removeMember: (partyAcId: string, membershipId: string) => http.del(`/v1/admin/customers/${partyAcId}/members/${membershipId}`),
  /** spec admin-views G1: a booth's area (tehsil / ward) and village. */
  setBoothPlace: (state: string, ac: number, no: number, p: { area?: string | null; village?: string | null }) => http.patch(`/v1/admin/booths/${state}/${ac}/${no}/place`, p),
  superAdmins: () => http.get<{ userId: string; name: string; mobile: string | null; email?: string | null; since: string }[]>('/v1/admin/super-admins'),
  /** spec accounts-access AC12: by Google / sign-in email (a mobile only in local test mode). */
  addSuperAdmin: (who: { email?: string; mobile?: string }, name: string) => http.post('/v1/admin/super-admins', { ...who, name }),
  removeSuperAdmin: (userId: string) => http.del(`/v1/admin/super-admins/${userId}`),
  imports: (state: string) => http.get<ImportJob[]>(`/v1/admin/imports?state=${state}`),
  importJob: (state: string, id: string) => http.get<ImportJob>(`/v1/admin/imports/${id}?state=${state}`),
  upload: (form: FormData) => http.form<{ jobId: string; stateCode: string }>('/v1/admin/imports', form),
  confirmImport: (state: string, id: string) => http.post(`/v1/admin/imports/${id}/confirm?state=${state}`),
  cancelImport: (state: string, id: string) => http.post(`/v1/admin/imports/${id}/cancel?state=${state}`),
  decideHeld: (state: string, id: string, body: { all: 'move' | 'reject' } | { decisions: { rowNo: number; decision: 'move' | 'reject' }[] }) =>
    http.post<{ held: HeldRow[] }>(`/v1/admin/imports/${id}/held?state=${state}`, body),
  // Customer CMS, users, vote trace (spec customer-cms)
  customers: () => http.get<Customer[]>('/v1/admin/customers'),
  customer: (id: string) => http.get<Customer>(`/v1/admin/customers/${id}`),
  saveCustomer: (id: string, p: CustomerPatch) => http.patch<Customer>(`/v1/admin/customers/${id}`, p),
  copyCustomer: (id: string, fromId: string) => http.post<Customer>(`/v1/admin/customers/${id}/copy`, { fromId }),
  uploadImage: (id: string, kind: 'logo' | 'photo' | 'banner', form: FormData) => http.form<{ url: string }>(`/v1/admin/customers/${id}/upload?kind=${kind}`, form),
  users: (f: UserFilter = {}) => http.get<{ items: AdminUser[]; total: number; offset: number; limit: number }>(`/v1/admin/users${qs(f)}`),
  block: (id: string, reason: string) => http.post(`/v1/admin/users/${id}/block`, { reason }),
  unblock: (id: string, reason: string) => http.post(`/v1/admin/users/${id}/unblock`, { reason }),
  signOutUser: (id: string) => http.post(`/v1/admin/users/${id}/signout`),
  updateMembership: (id: string, p: { reason: string; role?: 'admin' | 'volunteer'; booths?: number[]; before?: number[]; remove?: true }) => http.patch(`/v1/admin/memberships/${id}`, p),
  trace: (state: string, ac: number, epic: string) => http.get<Trace>(`/v1/admin/trace?state=${state}&ac=${ac}&epic=${encodeURIComponent(epic)}`),
  // Polling day (spec polling-day S1–S3, A2)
  elections: () => http.get<Election[]>('/v1/admin/elections'),
  addElection: (e: ElectionInput) => http.post<{ id: string }>('/v1/admin/elections', e),
  updateElection: (state: string, id: string, p: Partial<Omit<ElectionInput, 'stateCode'>> & { status?: Election['status'] }) => http.patch<Election>(`/v1/admin/elections/${state}/${id}`, p),
  booths: (state: string, ac: number, missing?: boolean) => http.get<{ items: AdminBooth[]; total: number; missing: number }>(`/v1/admin/booths${qs({ state, ac, missing: missing ? 1 : undefined })}`),
  setBooth: (state: string, ac: number, no: number, p: { lat: number | null; lng: number | null }) => http.patch(`/v1/admin/booths/${state}/${ac}/${no}`, p),
  boothLocations: (stateCode: string, acNo: number, rows: { no: number; lat: number; lng: number }[], dryRun: boolean) =>
    http.post<{ ok: number; saved: number; errors: { line: number; no: number; error: 'booth_unknown' | 'out_of_range' }[] }>('/v1/admin/booths/locations', { stateCode, acNo, rows, dryRun }),
  customerPolling: (id: string) => http.get<PollingPage>(`/v1/admin/customers/${id}/polling`),
  // spec accounts-access AC7, AC8, AC10, AC4
  accessRequests: (status: 'pending' | 'all' = 'pending') => http.get<AccessRequestRow[]>(`/v1/admin/access-requests${qs({ status })}`),
  approveAccess: (id: string, p: { partyId?: string; newPartyName?: string; stateCode: string; wholeState?: boolean; acNos?: number[]; createMissing?: boolean }) =>
    http.post<{ ok: boolean; partyId: string }>(`/v1/admin/access-requests/${id}/approve`, p),
  rejectAccess: (id: string, reason: string) => http.post(`/v1/admin/access-requests/${id}/reject`, { reason }),
  adminAccess: (userId: string) => http.get<AdminAccess>(`/v1/admin/users/${userId}/admin-access`),
  addAdminAccess: (userId: string, p: { partyId: string; stateCode: string; wholeState?: boolean; acNos?: number[]; createMissing?: boolean }) =>
    http.post<AdminAccess>(`/v1/admin/users/${userId}/admin-access`, p),
  removeStateAccess: (userId: string, partyId: string, state: string) => http.del<AdminAccess>(`/v1/admin/users/${userId}/admin-access/state/${partyId}/${state}`),
  volunteerRequests: (customerId: string) => http.get<VolunteerRequest[]>(`/v1/admin/customers/${customerId}/requests`),
  /** spec usability-r2 S1: volunteer requests of every team (oldest first). */
  allVolunteerRequests: (f: { state?: string; customer?: string } = {}) => http.get<TeamVolunteerRequest[]>(`/v1/admin/volunteer-requests${qs(f)}`),
  /** spec usability-r2 S2: a team as its admin (used as the active membership). */
  teamAsAdmin: (customerId: string) => http.get<MembershipInfo>(`/v1/admin/customers/${customerId}/as-admin`),
  approveVolunteer: (customerId: string, membershipId: string, booths: number[]) => http.post(`/v1/admin/customers/${customerId}/requests/${membershipId}/approve`, { booths }),
  rejectVolunteer: (customerId: string, membershipId: string, reason: string) => http.post(`/v1/admin/customers/${customerId}/requests/${membershipId}/reject`, { reason }),
  setUserMobile: (userId: string, mobile: string | null, reason: string) => http.patch(`/v1/admin/users/${userId}/mobile`, { mobile, reason }),
};

export const authApi = {
  requestOtp: (mobile: string) => http.open<{ sent: boolean; devCode?: string }>('/v1/auth/otp/request', { mobile }),
  verifyOtp: (mobile: string, code: string) => http.open<{ accessToken: string; refreshToken: string; deletionCancelled?: boolean }>('/v1/auth/otp/verify', { mobile, code }),
  /** Account deletion (spec account-deletion): code to the account's own mobile, then the request. */
  deleteCode: () => http.post<{ sent: boolean; devCode?: string }>('/v1/me/delete/code'),
  deleteAccount: (code: string) => http.post<{ ok: boolean; dueAt: string }>('/v1/me/delete', { confirm: 'DELETE', code }),
  me: () => http.get<MeInfo>('/v1/me'),
  firebase: (idToken: string) => http.open<{ accessToken: string; refreshToken: string; deletionCancelled?: boolean }>('/v1/auth/firebase', { idToken }),
  logout: (refreshToken: string) => http.open('/v1/auth/logout', { refreshToken }),
  checkCode: (code: string) => http.post<{ partyName: string; stateCode?: string; acNo: number; acName: string; booths: { no: number; name: string; village: string }[] }>('/v1/join/check', { code }),
  join: (code: string, name: string, booths: number[]) => http.post<{ status: string }>('/v1/join', { code, name, booths }),
  /** spec accounts-access */
  profile: (p: { name: string; mobile: string; lang?: string }) => http.patch<{ ok: boolean }>('/v1/me/profile', p),
  accessRequest: (p: AccessRequestInput) => http.post<{ id: string }>('/v1/access-requests', p),
  withdrawRequest: (id: string) => http.del(`/v1/access-requests/${id}`),
  states: () => http.get<{ code: string; name: string; nameLocal?: string | null }[]>('/v1/catalog/states'),
  acs: (state: string) => http.get<{ acNo: number; name: string; nameLocal?: string | null }[]>(`/v1/catalog/acs${qs({ state })}`),
  /** spec party-states A2: national parties + the parties of the state. */
  parties: (state: string) => http.get<{ id: string; name: string }[]>(`/v1/catalog/parties?state=${encodeURIComponent(state)}`),
  overview: () => http.get<{ rows: OverviewRow[] }>('/v1/me/overview'),
  deleteWithToken: (idToken: string) => http.post<{ ok: boolean; dueAt: string }>('/v1/me/delete', { confirm: 'DELETE', idToken }),
};

export interface AccessRequestInput {
  partyId?: string; partyName: string; stateCode: string; wholeState?: boolean; acNos?: number[]; designation: string; note?: string;
}
export interface AccessRequestRow {
  id: string; userId: string; name: string; mobile: string | null; email: string | null; partyId: string | null; partyName: string;
  stateCode: string; wholeState: boolean; acNos: number[]; designation: string; note: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'withdrawn'; reason: string | null; createdAt: string; decidedAt: string | null;
}
export interface OverviewRow {
  membershipId: string; partyName: string; stateCode: string; acNo: number; acName: string; volunteers: number; pending: number; contactedPct: number; contacted?: number; voters?: number; active?: boolean;
}
export interface AdminAccess {
  states: { partyId: string; partyName: string; stateCode: string; since: string }[];
  assemblies: { membershipId: string; partyId: string; partyName: string; stateCode: string; acNo: number; acName: string; source: 'direct' | 'state' }[];
}
export interface TeamVolunteerRequest extends VolunteerRequest { customerId: string; partyName: string; appName: string | null; stateCode: string; acNo: number; acName: string }
export interface VolunteerRequest { membershipId: string; userId: string; name: string; mobile: string | null; email: string | null; requestedAt: string; booths: number[] }
