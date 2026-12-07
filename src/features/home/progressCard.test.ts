/** TC-HP-C1 (docs/test-cases/home-progress-card.md): the volunteer Home has no "today's target" card (owner 2026-12-07). */
import fs from 'node:fs';
import path from 'node:path';

describe('home-progress-card HP1', () => {
  it('TC-HP-C1 volunteer Home does not render the progress card', () => {
    const home = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/(home)/home.tsx'), 'utf8');
    expect(home).not.toMatch(/<ProgressCard\b/);
    expect(home).not.toContain("from '@/features/home/Progress'");
  });
});
