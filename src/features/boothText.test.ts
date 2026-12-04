/** spec booth-address-first-voter B1 reverted (owner 2026-12-01): a booth is named by its polling station name again. */
import { boothDisplayText } from '@/features/data';

describe('booth name, not address (B1 reverted)', () => {
  it('uses the polling station name even when an address exists', () => {
    expect(boothDisplayText({ no: 12, name: 'KHANPUR', address: 'GOVT. ELEMENTARY SCHOOL, KHANPUR' } as never)).toBe('KHANPUR');
  });
  it('falls back to the address only when there is no name', () => {
    expect(boothDisplayText({ no: 12, name: '', address: 'GOVT. SCHOOL' } as never)).toBe('GOVT. SCHOOL');
  });
});
