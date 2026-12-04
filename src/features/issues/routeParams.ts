/** spec booth-page-issue I1: `/admin/issues?booth=N&new=1` (from the admin booth page) → open the form for booth N. */
export function issueRouteParams(p: { booth?: string; new?: string }): { booth: number | null; openNew: boolean } {
  const n = Number(p.booth);
  const booth = Number.isInteger(n) && n >= 1 && n <= 9999 ? n : null;
  return { booth, openNew: !!booth && p.new === '1' };
}
