/** TC-AB-27 (docs/test-cases/admin-booths.md, spec AB20): the booth list and Save bar fit every phone. */
import { PANEL_CHROME, SHEET_CHROME, boothListHeight, sheetBodyMax, sheetTotal } from './sheetSize';

// [width, height, status bar, home bar]
const PHONES = [
  ['iPhone SE 1st gen', 320, 568, 20, 0],
  ['small Android', 360, 640, 24, 0],
  ['iPhone 14', 390, 844, 47, 34],
  ['large phone', 430, 932, 59, 34],
] as const;
const PICKER_TOP = 50 + 144; // the box (no caption in a sheet) + search / filters / select-all
const BAR = 94;
const BAR_WARN = 154;

describe('sheet sizes (AB20)', () => {
  it.each(PHONES)('TC-AB-27 %s: list ≥ 100 and the whole sheet fits', (_n, _w, height, top, bottom) => {
    const bars = height >= 640 ? [BAR, BAR_WARN] : [BAR];
    for (const bar of bars) {
      const body = sheetBodyMax({ height, wide: false, top, bottom, bar });
      const list = boothListHeight(body, PICKER_TOP);
      expect(list).toBeGreaterThanOrEqual(100);
      expect(list + PICKER_TOP + PANEL_CHROME).toBeLessThanOrEqual(body + 1); // the open picker fits the body (no sheet scroll)
      expect(sheetTotal({ height, top, bottom, bar, body })).toBeLessThanOrEqual(height - top);
    }
  });

  it('TC-AB-27 sheets without a Save bar keep 75 % (70 % on the wide web)', () => {
    expect(sheetBodyMax({ height: 800, wide: false, top: 24, bottom: 0 })).toBe(600);
    expect(sheetBodyMax({ height: 800, wide: true, top: 0, bottom: 0 })).toBe(560);
    expect(sheetBodyMax({ height: 800, wide: true, top: 0, bottom: 0, bar: 100 })).toBe(454);
    expect(sheetBodyMax({ height: 680, wide: true, top: 0, bottom: 0, bar: 82 })).toBe(370); // measured: the dialog's own limit
  });

  it('TC-AB-27 keyboard open: bar hidden, sheet stays above the keyboard', () => {
    const body = sheetBodyMax({ height: 640, wide: false, top: 24, bottom: 0, bar: BAR, keyboard: 300 });
    expect(sheetTotal({ height: 640, top: 24, bottom: 0, bar: BAR, body, keyboard: 300 })).toBeLessThanOrEqual(640 - 24 - 300);
    expect(SHEET_CHROME).toBe(63);
  });

  it('TC-AB-27 list height is clamped to 100 … 420', () => {
    expect(boothListHeight(100, 194)).toBe(100);
    expect(boothListHeight(2000, 194)).toBe(420);
  });
});
