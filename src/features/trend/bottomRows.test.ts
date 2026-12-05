/** TC-TB-4 (docs/test-cases/trend-booths.md): the Trend bottom list and its strength counts. */
import type { Trend, TrendChild } from '@/api/adminApi';
import { bottomRows, strengthCounts } from './places';

const c = (key: string, strength: TrendChild['strength']): TrendChild => ({ key, name: key, ours: 40, swing: 1, winner: 'JVP', margin: 10, group: 'safe', strength });
const zones = [c('z1', 'S'), c('z2', 'W')];
const boothRows = [c('1', 'S'), c('2', 'M'), c('3', 'W'), c('4', 'W')];

describe('Trend bottom list (spec trend-booths R1/R3)', () => {
  it('whole assembly shows booths, not zones; other levels keep their children', () => {
    expect(bottomRows({ children: zones, booths: boothRows } as Trend, true)).toBe(boothRows);
    expect(bottomRows({ children: zones } as Trend, true)).toBe(zones); // older server without booths
    expect(bottomRows({ children: zones, booths: boothRows } as Trend, false)).toBe(zones);
  });
  it('counts All / Strong / Moderate / Weak', () => {
    expect(strengthCounts(boothRows)).toEqual({ all: 4, S: 1, M: 1, W: 2 });
  });
});
