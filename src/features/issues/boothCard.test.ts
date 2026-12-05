/** TC-IB-6 (docs/test-cases/booth-issues-events-colours.md). */
import { boothSummary } from './logic';
import type { Issue } from '@/api/issuesApi';

const it_ = (id: string, status: Issue['status'], createdAt: string): Issue => ({
  id, booth: 45, category: 'road', title: id, details: null, status, lat: null, lng: null,
  createdBy: { id: 'u', name: 'A', role: 'admin' }, mine: false, createdAt, updatedAt: createdAt, resolvedAt: null,
});

it('counts by status and picks the 3 newest not fixed', () => {
  const s = boothSummary([
    it_('a', 'open', '2026-12-01T00:00:00Z'), it_('b', 'resolved', '2026-12-05T00:00:00Z'), it_('c', 'in_progress', '2026-12-03T00:00:00Z'),
    it_('d', 'open', '2026-12-04T00:00:00Z'), it_('e', 'open', '2026-12-02T00:00:00Z'),
  ], { open: 3, in_progress: 1, resolved: 1 });
  expect(s.counts).toEqual({ open: 3, in_progress: 1, resolved: 1 });
  expect(s.top.map((x) => x.id)).toEqual(['d', 'c', 'e']);
});
