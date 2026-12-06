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

export const keyOf = (b: BoothProgress, l: Level) => (l === 'booth' ? String(b.no) : l === 'zone' ? b.zone : (l === 'block' ? b.block : b.area) ?? '');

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

// ---------- spec dec06-fixes I1b: the task page — the admin picks how to see it ----------
export type TaskSort = 'least' | 'most' | 'name';

/** "Only in" choices: every place of the levels above the chosen "See by" level (zone, block, area). */
export function placeOptions(booths: BoothProgress[], levels: Level[], seeBy: Level, noName: string) {
  const upTo = levels.indexOf(seeBy);
  return levels.slice(0, Math.max(0, upTo)).filter((l) => l !== 'booth').flatMap((l) =>
    groupsAt(booths, l, noName).filter((g) => g.key).map((g) => ({ value: `${l}:${g.key}`, label: g.label, level: l, targeted: g.targeted })));
}

/** Booths inside any of the picked places (none picked = all). */
export function onlyIn(booths: BoothProgress[], picks: string[]) {
  if (!picks.length) return booths;
  const want = picks.map((p) => { const i = p.indexOf(':'); return { level: p.slice(0, i) as Level, key: p.slice(i + 1) }; });
  return booths.filter((b) => want.some((w) => keyOf(b, w.level) === w.key));
}

export function sortGroups(gs: Group[], sort: TaskSort) {
  const out = [...gs];
  if (sort === 'least') out.sort((a, b) => a.pct - b.pct || b.targeted - a.targeted);
  else if (sort === 'most') out.sort((a, b) => b.pct - a.pct || b.targeted - a.targeted);
  return out; // 'name': groupsAt order (booth number / place name)
}

/** spec dec06-fixes R4: "Only in" lists the places of the chosen "See by" level; picking some shows only those rows. */
export const levelOptions = (booths: BoothProgress[], level: Level, noName: string) => groupsAt(booths, level, noName);
export const onlyRows = (gs: Group[], picks: string[]) => (picks.length ? gs.filter((g) => picks.includes(g.key)) : gs);
