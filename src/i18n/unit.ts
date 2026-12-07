/**
 * spec ward-relation W1/W2: a ward team (Chandigarh) reads "Ward" where an assembly team reads "AC / Assembly".
 * The ward files hold only the team-facing texts that change; switching back puts the shipped texts back, so every
 * assembly team sees exactly what it saw before. Super-admin texts are never swapped.
 */
import en from './en.json';
import hi from './hi.json';
import pa from './pa.json';
import { i18n } from './index';
import wardEn from './ward/en.json';
import wardHi from './ward/hi.json';
import wardPa from './ward/pa.json';

export type Unit = 'ac' | 'ward';
type Tree = { [k: string]: string | Tree };

const BASE: Record<string, Tree> = { en, hi, pa } as unknown as Record<string, Tree>;
const WARD: Record<string, Tree> = { en: wardEn, hi: wardHi, pa: wardPa } as unknown as Record<string, Tree>;

/** The shipped texts for the keys the ward file changes (same shape). */
function original(base: Tree, ward: Tree): Tree {
  const out: Tree = {};
  for (const [k, v] of Object.entries(ward)) {
    const b = base[k];
    if (typeof v === 'string') { if (typeof b === 'string') out[k] = b; } else if (b && typeof b === 'object') out[k] = original(b, v);
  }
  return out;
}

/** spec ward-relation W1: ward texts only inside a ward team (admin or volunteer mode); super-admin and no team = assembly. */
export const unitFor = (mode: string | null, m: { unit?: Unit } | null): Unit => (mode && mode !== 'platform' && m?.unit === 'ward' ? 'ward' : 'ac');

let current: Unit = 'ac';
export const currentUnit = () => current;

export function applyUnit(unit: Unit) {
  if (unit === current) return;
  current = unit;
  for (const lng of Object.keys(WARD)) {
    i18n.addResourceBundle(lng, 'translation', unit === 'ward' ? WARD[lng] : original(BASE[lng], WARD[lng]), true, true);
  }
  // Re-render screens that read the texts (react-i18next listens to languageChanged).
  if (i18n.isInitialized) void i18n.changeLanguage(i18n.language);
}
