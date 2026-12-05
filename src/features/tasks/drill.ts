/**
 * spec dec06-fixes I1: a task's progress, from the level it was made for down to booths.
 * Whole assembly / zones → zone → block → area → booth; blocks → block → area → booth; areas → area → booth; booths → booth.
 * A level is skipped when this assembly has no names for it (e.g. no blocks).
 */
export type Level = 'zone' | 'block' | 'area' | 'booth';
export interface BoothProgress { no: number; name: string; zoneId: string | null; zone: string; block: string | null; area: string | null; targeted: number; completed: number }
export interface Group { key: string; label: string; targeted: number; completed: number; pct: number }
export type Path = { level: Level; key: string; label: string }[];

const START: Record<string, Level[]> = {
  all: ['zone', 'block', 'area', 'booth'], zones: ['zone', 'block', 'area', 'booth'],
  blocks: ['block', 'area', 'booth'], areas: ['area', 'booth'], booths: ['booth'],
};

const keyOf = (b: BoothProgress, l: Level) => (l === 'booth' ? String(b.no) : l === 'zone' ? b.zone : (l === 'block' ? b.block : b.area) ?? '');

/** The levels to walk for this task, leaving out levels with no names in these booths. */
export function levelsFor(scopeKind: string | undefined, booths: BoothProgress[]): Level[] {
  return (START[scopeKind ?? 'all'] ?? START.all).filter((l) => l === 'booth' || booths.some((b) => keyOf(b, l) && keyOf(b, l) !== 'Unassigned'));
}

/** The booths inside the picked path. */
export const within = (booths: BoothProgress[], path: Path) => booths.filter((b) => path.every((p) => keyOf(b, p.level) === p.key));

export const pctOf = (completed: number, targeted: number) => (targeted ? Math.round((completed / targeted) * 1000) / 10 : 0);

/** Groups at one level (booths in number order; places in name order, unnamed last). */
export function groupsAt(booths: BoothProgress[], level: Level, noName: string): Group[] {
  const m = new Map<string, Group & { no: number }>();
  for (const b of booths) {
    const key = keyOf(b, level);
    const label = level === 'booth' ? `${b.no} · ${b.name}` : key || noName;
    const g = m.get(key) ?? { key, label, targeted: 0, completed: 0, pct: 0, no: b.no };
    g.targeted += b.targeted;
    g.completed += b.completed;
    m.set(key, g);
  }
  const out = [...m.values()].map((g) => ({ ...g, pct: pctOf(g.completed, g.targeted) }));
  out.sort((a, b) => (level === 'booth' ? a.no - b.no : !a.key ? 1 : !b.key ? -1 : a.label.localeCompare(b.label)));
  return out.map(({ no: _no, ...g }) => g);
}
