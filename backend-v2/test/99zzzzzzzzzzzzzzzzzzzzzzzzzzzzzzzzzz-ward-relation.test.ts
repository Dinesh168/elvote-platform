/** TC-WR-1 … TC-WR-4, TC-WR-6, TC-WR-11 (docs/test-cases/ward-relation.md): relation words and ward units. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { unitOf } from '../src/config.js';
import { closeAll } from '../src/db/pools.js';
import { checkBoothsExist } from '../src/lib/boothAssign.js';
import { checkRow } from '../src/lib/imports.js';
import { relLabel } from '../src/lib/voters.js';
import { call, login, start } from './helpers.js';

const row = (relation: string) => checkRow({ part_no: '1', sno: '1', epic: 'ABC1234567', name: 'Test Voter', gender: 'M', relation }).data?.relation;

beforeAll(async () => { await start(); });
afterAll(async () => { await closeAll(); });

describe('relation words (R1)', () => {
  it('TC-WR-1 father words → F (and unknown / empty stay F)', () => {
    for (const w of ['Father', 'father', 'F', 'S/o', 'D/o', 'S/O', 'पिता', 'ਪਿਤਾ', '', 'xyz']) expect([w, row(w)]).toEqual([w, 'F']);
  });
  it('TC-WR-2 husband / wife / spouse words → H', () => {
    for (const w of ['Husband', 'HUSBAND', 'Wife', 'wife', 'Spouse', 'H', 'W/o', 'w/o', 'पति', 'पत्नी', 'ਪਤੀ', 'ਪਤਨੀ', ' Wife ']) expect([w, row(w)]).toEqual([w, 'H']);
  });
  it('TC-WR-3 mother → M, other → O', () => {
    for (const w of ['Mother', 'M', 'M/o', 'माता', 'ਮਾਤਾ']) expect([w, row(w)]).toEqual([w, 'M']);
    for (const w of ['Other', 'others', 'O', 'अन्य', 'ਹੋਰ']) expect([w, row(w)]).toEqual([w, 'O']);
  });
});

describe('relation labels (R2, R3)', () => {
  it('TC-WR-4 H by gender, O neutral, F / M unchanged', () => {
    expect(relLabel('H', 'M')).toBe('H/o');
    expect(relLabel('H', 'F')).toBe('W/o');
    expect(relLabel('H', 'T')).toBe('W/o');
    expect(relLabel('O', 'M')).toBe('Rel');
    expect(relLabel('O', 'F')).toBe('Rel');
    expect(relLabel('F', 'F')).toBe('D/o');
    expect(relLabel('F', 'M')).toBe('S/o');
    expect(relLabel('M', 'M')).toBe('S/o');
    expect(relLabel('M', 'F')).toBe('D/o');
  });
});

describe('units (W1, W3, W4)', () => {
  it('TC-WR-6 Chandigarh is a ward state; every other state an assembly; /me sends the unit', async () => {
    expect(unitOf('CH')).toBe('ward');
    for (const s of ['PB', 'UP', 'HR', 'XX', '']) expect(unitOf(s)).toBe('ac');
    const me = (await call((await login('9000000002')).token).get('/v1/me')).json() as { memberships: { stateCode: string; unit: string }[] };
    expect(me.memberships.length).toBeGreaterThan(0);
    for (const m of me.memberships) expect(m.unit).toBe(unitOf(m.stateCode));
  });

  it('TC-WR-11 a booth not in the list says "assembly" for an assembly state', async () => {
    await expect(checkBoothsExist('PB', 66, [9999])).rejects.toThrow('Some booth numbers are not in this assembly.');
    const { boothsMissingText } = await import('../src/lib/boothAssign.js');
    expect(boothsMissingText('CH')).toBe('Some booth numbers are not in this ward.');
    expect(boothsMissingText('PB')).toBe('Some booth numbers are not in this assembly.');
  });
});
