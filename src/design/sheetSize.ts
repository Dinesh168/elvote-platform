/**
 * Sheet and booth-list sizes (spec admin-booths AB20): a sheet with a fixed Save bar may use the whole screen height, and
 * the booth list takes what is left after the picker's top part, so everything fits on small and large phones alike.
 * Pure numbers, so they can be tested for each phone size.
 */
import { spacing } from './tokens';

/** Sheet top padding (6) + grabber (5) + title row (52). */
export const SHEET_CHROME = 63;
/**
 * Space in the sheet's rows that is neither the box, the picker's top part nor the list (measured on the web build,
 * 2026-12-08): group margin 20 + body padding 8 above the box; gap 6 + border 1 + panel padding 8 above the top part;
 * gap 8 above the list; panel padding 8 + border 1 + body padding 8 under it.
 */
export const PANEL_CHROME = 70; // measured 67 (phone) / 69 (wide web dialog), plus rounding
export const LIST_MIN = 100;
export const LIST_MAX = 420;

interface SheetDims { height: number; top: number; bottom: number; bar?: number; keyboard?: number }

/** Space under a phone sheet's rows: the home bar (or the keyboard) plus a small gap. */
const padBottom = ({ bottom, keyboard = 0 }: SheetDims) => (keyboard > 0 ? spacing.sm : bottom + spacing.sm);

/** Tallest the sheet's scrolling rows may be. Without a bar: unchanged (75 % phone, 70 % wide web). */
export function sheetBodyMax(d: SheetDims & { wide: boolean }): number {
  const { height, wide, top, bar, keyboard = 0 } = d;
  if (bar == null) return Math.round(height * (wide ? 0.7 : 0.75));
  // Wide web dialog: also bound by its own limit, 85 % of the window less its 24 px margins, its title row (69) and
  // bottom padding (16).
  if (wide) return Math.max(160, Math.min(Math.round(height * 0.7), Math.floor(0.85 * (height - 48)) - 69 - 16) - bar);
  const shownBar = keyboard > 0 ? 0 : bar; // the bar hides while typing
  return Math.max(LIST_MIN, height - keyboard - top - spacing.sm - SHEET_CHROME - shownBar - padBottom(d));
}

/** Whole phone sheet height (for tests): title, rows, bar and the space under it. */
export function sheetTotal(d: SheetDims & { body: number }): number {
  const shownBar = (d.keyboard ?? 0) > 0 ? 0 : d.bar ?? 0;
  return spacing.sm + SHEET_CHROME + d.body + shownBar + padBottom(d);
}

/** Height of the booth list: what the sheet's rows leave after the picker's top part (`used`). */
export function boothListHeight(avail: number, used: number): number {
  return Math.min(LIST_MAX, Math.max(LIST_MIN, Math.round(avail - used - PANEL_CHROME)));
}
