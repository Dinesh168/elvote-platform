/**
 * spec old-epic B1–B3: EPIC numbers. New style `ABC1234567`; old state style `UP/75/123/0123456` (stored with `/`).
 * One place for the rules so the upload, polling-day find and voter search agree.
 */
const NEW_STYLE = /^[A-Z]{2,4}\d{5,10}$/;
const OLD_STYLE = /^[A-Z]{2,3}\/\d{2}\/\d{3}\/\d{6,7}$/;

/** Spaces removed, upper case, `\` read as `/`; `ABC/1234567` (one stray slash) becomes `ABC1234567`. */
export function normEpic(raw: string): string {
  const e = raw.replace(/\s/g, '').toUpperCase().replace(/\\/g, '/');
  return /^[A-Z]{2,4}\/\d{5,10}$/.test(e) ? e.replace('/', '') : e;
}

/** A complete EPIC (after normEpic). */
export const isEpic = (e: string) => NEW_STYLE.test(e) || OLD_STYLE.test(e);

/** A complete old-style EPIC (after normEpic). */
export const isOldEpic = (e: string) => OLD_STYLE.test(e);

/** Typed text that starts like an old-style EPIC (`UP/75`, `UP\75\1…`), after normEpic. */
export const oldEpicStart = (e: string) => /^[A-Z]{2,3}\/\d{2}(\/\d{0,3}(\/\d{0,7})?)?$/.test(e);
