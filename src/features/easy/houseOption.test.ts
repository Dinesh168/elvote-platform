/** TC-FN-1 (docs/test-cases/booth-issues-events-colours.md): no family names in drop-downs. */
import type { TFunction } from 'i18next';
import { houseOption } from './logic';

const t = ((k: string, o?: Record<string, unknown>) => `${k}:${JSON.stringify(o ?? {})}`) as unknown as TFunction;

it('house choice shows the house number and voter count, never a voter name', () => {
  const h = { house: '12', size: 5, head: { name: 'Ramesh Kumar' } };
  const o = houseOption(t, h);
  expect(o.title).toContain('"no":"12"');
  expect(o.subtitle).toContain('"n":5');
  expect(JSON.stringify(o)).not.toContain('Ramesh');
});
