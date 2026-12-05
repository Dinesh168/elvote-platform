/**
 * Party colours (spec booth-issues-events-colours A7/A8). The server sends each party code's own colour; anything
 * unknown is grey. Real colours from Wikipedia "Module:Political party" (checked 2026-12-03).
 */
import { partyPalette } from '@/design/tokens';

export const NO_PARTY_COLOUR = partyPalette.none;
export const REAL_PARTY_COLOURS = partyPalette.real;

export const partyColour = (colours: Record<string, string> | undefined, code: string) => colours?.[code] ?? NO_PARTY_COLOUR;

/** Light colours (e.g. yellow) get a dark outline so they show on white. */
export function isLight(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.75;
}
