/** TC-MW-1 (docs/test-cases/map-no-winner.md). */
import { DEFAULT_MAP_MODE, MAP_MODES } from './modes';

it('TC-MW-1 the map has no "Who won" mode; Last result stays the default', () => {
  expect(MAP_MODES).toEqual(['contacted', 'strength', 'result', 'volunteers', 'meetings']);
  expect(MAP_MODES).not.toContain('winner');
  expect(DEFAULT_MAP_MODE).toBe('result');
});
