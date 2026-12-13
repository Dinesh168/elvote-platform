/**
 * Design tokens: "Clear" iOS-style theme. Source of truth: docs/DESIGN_SYSTEM.md §3.
 * Screens must use these, never raw colour values (enforced by tokens.test.ts).
 */
import type { GroupCode } from '@/api/types';

export const colors = {
  bg: '#F2F2F7',
  surface: '#FFFFFF',
  text: '#000000',
  textSecondary: '#6C6C70',
  textTertiary: '#8E8E93',
  textOnAccent: '#FFFFFF',
  separator: 'rgba(60,60,67,0.18)',
  fill: 'rgba(118,118,128,0.12)',
  pressed: '#E5E5EA',
  chevron: '#C4C4C7',
  accent: '#184BA1', // ElVote brand blue (logo kit)
  accentTint: 'rgba(24,75,161,0.10)',
  accentSoft: '#E8EDF6',
  accentStrong: '#113571',
  success: '#1B7F3B',
  /** Green text on successTint (chips): 5.7:1 on the tint over the page background. */
  successText: '#14662F',
  successFill: '#34C759',
  successTint: 'rgba(52,199,89,0.14)',
  danger: '#D70015',
  dangerFill: '#FF3B30',
  dangerTint: 'rgba(255,59,48,0.12)',
  warning: '#B45309',
  warningFill: '#FF9500',
  /** Amber pill background ("3 to send"), spec usability-r2 H2. */
  warningTint: 'rgba(255,149,0,0.16)',
  /** iPhone keyboard Done bar (spec usability-r2 U3). */
  keyboardBar: '#F0F1F3',
  /** Camera screen background (QR scanner). */
  cameraBg: '#0B0B0C',
  /** Light overlay on an accent-coloured button (scan icon box). */
  onAccentTint: 'rgba(255,255,255,0.18)',
  overlay: 'rgba(0,0,0,0.32)',
  /** Dim layer behind tips and the side menu. */
  scrim: 'rgba(0,0,0,0.55)',
  toast: 'rgba(28,28,30,0.94)',
  toastAction: '#A5B4FC',
  toastSuccess: '#30D158',
  grabber: '#C7C7CC',
  tabBar: 'rgba(249,249,251,0.94)',
  keypadBg: '#D1D4DB',
  keypadKey: '#FFFFFF',
  keypadFn: '#ABB0BA',
  keypadDisabled: '#A9ADB6',
  ringTrack: '#E5E5EA',
  notMetDot: '#C7C7CC',
  iconMobile: '#34C759',
  iconHouse: '#FF9500',
  iconAge: '#007AFF',
  iconGender: '#AF52DE',
  iconTask: '#FF9500',
  deviceFrame: '#1C1C1E',
} as const;

export type GroupTone = { strong: string; tint: string; card: string; text: string };

/**
 * spec easy-redesign V1: `card` = the whole voter card / house box tint (owner: "colour the whole card green");
 * `text` = the group word on that tint (AA contrast). `tint` stays the lighter fill for chips and buttons.
 */
export const group: Record<GroupCode, GroupTone> & { none: GroupTone } = {
  our: { strong: '#1B7F3B', tint: '#F0FAF2', card: '#DCF2E2', text: '#14662F' },
  target: { strong: '#B45309', tint: '#FFF8EB', card: '#FFEACB', text: '#8A3F06' },
  opp: { strong: '#D70015', tint: '#FFF0F1', card: '#FFDCE0', text: '#A50D26' },
  none: { strong: '#6C6C70', tint: '#FFFFFF', card: '#FFFFFF', text: '#4A4A4F' }, // "Not met" text: 5.1:1 on white (was 3.3:1)
};

/** spec easy-redesign: the frame and strip of the voter card being marked, and the path line. */
export const easy = {
  active: '#184BA1',
  activeRing: 'rgba(24,75,161,0.18)',
  band: '#DCE4F2',
  bandText: '#113571',
  pill: '#3A3A3C',
  dashed: '#8E8E93',
  tileBorder: '#C7C7CC',
  helpBlue: '#113571',
  helpTint: '#E8EDF6',
  /** Report icons and the women / third-gender chart marks. */
  purple: '#7C3AED',
  teal: '#0E7490',
} as const;

/**
 * Chart mark colours (validated with the dataviz palette checker: CVD + normal-vision separation pass).
 * Target uses a yellower amber than the text token so it stays distinct from Opposition for colour-blind
 * readers. Marks only; every chart also shows text labels and numbers. Text keeps the `group` tokens.
 */
export const chart = {
  our: '#1B7F3B',
  target: '#CA8A04',
  opp: '#D70015',
  none: '#D1D1D6',
  series: '#184BA1',
  track: '#EEEEF3',
  /** Sequential steps (one hue, light → dark) for magnitude, e.g. % contacted on the map. */
  seq: ['#BAC9E3', '#7493C7', '#184BA1'],
} as const;

/** spec booth-map: colours used inside the map page (plain HTML, so they are passed in as values). */
export const mapColors = {
  bg: '#E9EEF2',
  pinBorder: '#FFFFFF',
  pinTextDark: '#FFFFFF',
  pinTextLight: '#111111',
  cluster: '#334155',
  me: '#1A73E8',
  shadow: '#000000',
} as const;

/** spec apple-sign-in O6: Apple's own button colours (Apple HIG: black button, white logo + text). Never themed. */
export const appleColors = {
  button: '#000000',
  text: '#FFFFFF',
} as const;

/** Quick party-colour choices for the super-admin (any #RRGGBB can also be typed). */
export const brandSwatches = ['#15803D', '#0E7490', '#1D4ED8', '#7C3AED', '#BE123C', '#C2410C', '#B45309', '#0F172A'] as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

export const radius = { sm: 7, md: 10, lg: 12, full: 999 } as const;

export const hairline = 0.5;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  paRegular: 'NotoSansGurmukhi_400Regular',
  paSemibold: 'NotoSansGurmukhi_600SemiBold',
  paBold: 'NotoSansGurmukhi_700Bold',
  hiRegular: 'NotoSansDevanagari_400Regular',
  hiSemibold: 'NotoSansDevanagari_600SemiBold',
  hiBold: 'NotoSansDevanagari_700Bold',
} as const;

export const type = {
  largeTitle: { fontSize: 32, lineHeight: 40, fontFamily: fonts.bold, letterSpacing: -0.5 },
  title2: { fontSize: 22, lineHeight: 28, fontFamily: fonts.bold },
  headline: { fontSize: 17, lineHeight: 22, fontFamily: fonts.semibold },
  body: { fontSize: 17, lineHeight: 22, fontFamily: fonts.regular },
  callout: { fontSize: 15, lineHeight: 20, fontFamily: fonts.regular },
  footnote: { fontSize: 13, lineHeight: 18, fontFamily: fonts.regular },
  caption: { fontSize: 12, lineHeight: 16, fontFamily: fonts.medium },
} as const;

/** Web desktop scale (spec web-desktop W4): denser than the phone scale, still ≥ 12 px. */
export const typeWeb = {
  largeTitle: { fontSize: 28, lineHeight: 34, fontFamily: fonts.bold, letterSpacing: -0.4 },
  title2: { fontSize: 20, lineHeight: 26, fontFamily: fonts.bold },
  headline: { fontSize: 15, lineHeight: 20, fontFamily: fonts.semibold },
  body: { fontSize: 15, lineHeight: 21, fontFamily: fonts.regular },
  callout: { fontSize: 14, lineHeight: 19, fontFamily: fonts.regular },
  footnote: { fontSize: 13, lineHeight: 18, fontFamily: fonts.regular },
  caption: { fontSize: 12, lineHeight: 16, fontFamily: fonts.medium },
} as const;

/** Web desktop chrome. */
export const web = {
  sidebar: 240,
  rail: 72,
  topBar: 64,
  contentMax: 1200,
  gutter: 32,
  border: '#E3E3E8',
  hover: '#F5F5F9',
  sidebarBg: '#FBFBFD',
  navActive: 'rgba(24,75,161,0.10)',
  focus: '#184BA1',
  buttonHover: '#144089', // ElVote blue, 15% darker (party colours derive their own in theme.ts)
} as const;

export const touch ={ min: 44, primary: 50, group: 56, row: 52 } as const;

export const motion = { press: 120, enter: 220 } as const;

/**
 * spec booth-issues-events-colours A7/A8: real party colours (Wikipedia, 2026-12-03; owner 2026-12-03 Set A: INC green, SAD maroon so Punjab parties differ),
 * grey for a party with no colour, and the ink used on top of a party swatch.
 */
export const partyPalette = {
  real: [
    { code: 'BJP', colour: '#FF9933' }, { code: 'INC', colour: '#138808' }, { code: 'AAP', colour: '#0072B0' },
    { code: 'SAD', colour: '#8B1A1A' }, { code: 'SP', colour: '#FF2222' }, { code: 'BSP', colour: '#22409A' },
  ],
  none: '#8E8E93',
  inkDark: '#111111',
  inkLight: '#FFFFFF',
} as const;

/** spec booth-issues-events-colours A6: one colour per event type (dots, icon squares); the type word is always shown too. */
export const eventKindColour = {
  personal: '#7C3AED', outreach: '#0E7490', rally: '#C2410C', door_to_door: '#15803D', other: '#475569',
} as const;
