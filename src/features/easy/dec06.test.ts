/** TC-I11-2.. (docs/test-cases/dec06-fixes.md): app-side checks for the December 6 fixes. */
import fs from 'node:fs';
import path from 'node:path';
import { sumStats, type BoothStatRow } from './logic';

const row = (no: number, volIds: string[]) => ({ no, total: 10, volunteers: volIds.length, volIds } as unknown as BoothStatRow);
const src = (p: string) => fs.readFileSync(path.join(__dirname, '../../..', p), 'utf8');

describe('I11 volunteer count', () => {
  it('TC-I11-2 a volunteer with several booths is counted once', () => {
    const t = sumStats([row(1, ['a', 'b']), row(2, ['a']), row(3, ['a', 'c'])]);
    expect(t.volunteers).toBe(3); // a, b, c (was 5)
    expect(t.total).toBe(30);
  });
  it('TC-I11-3 Team shows the approved count and the volunteer total', () => {
    const team = src('src/app/admin/team.tsx');
    expect(team).toContain('approvedN ? ` (${approvedN})`');
    expect(team).toContain("t('admin.nVolunteers', { count: volN })");
  });
});
