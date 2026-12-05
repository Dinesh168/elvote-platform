/** Map colour modes (spec map-no-winner R1: "Who won" removed; Last result is the default, spec map-results M1). */
export const MAP_MODES = ['contacted', 'strength', 'result', 'volunteers', 'meetings'] as const;
export type MapMode = (typeof MAP_MODES)[number];
export const DEFAULT_MAP_MODE: MapMode = 'result';
