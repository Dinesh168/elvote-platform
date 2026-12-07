/** TC-AB-22, TC-AB-23 (docs/test-cases/admin-booths.md, AB18): removed booths are never offered. */
import { getFixedT } from 'i18next';
import { ApiError } from '@/api/http';
import en from '@/i18n/en.json';

const mockRefresh = jest.fn(async (_o?: { force?: boolean }) => null);
jest.mock('@/features/session/boothRefresh', () => ({ refreshBooths: (o?: { force?: boolean }) => mockRefresh(o) }));
jest.mock('@/features/pollingDay/push', () => ({ listenPushReceived: () => () => undefined }));

// eslint-disable-next-line import/first
import { loadErrorText } from '@/features/common/QueryState';
// eslint-disable-next-line import/first
import { noteBoothGone, setOnBoothGone, votersRetry } from '@/features/data';
// eslint-disable-next-line import/first
import { BOOTH_CHECK_MS, startBoothWatch } from '@/features/session/useBoothWatch';

afterEach(() => { mockRefresh.mockClear(); jest.useRealTimers(); });

describe('AB18 removed booths are never offered', () => {
  it('TC-AB-22 a refused booth triggers a check at once, is not retried, and says it is no longer yours', () => {
    const gone = new ApiError(403, 'booth_forbidden', 'You do not have access to this.');
    const other = new ApiError(500, 'server', 'x');
    const seen = jest.fn();
    setOnBoothGone(seen);
    noteBoothGone(gone);
    noteBoothGone(other);
    expect(seen).toHaveBeenCalledTimes(1);
    expect(votersRetry(0, gone)).toBe(false);
    expect(votersRetry(0, other)).toBe(true);
    expect(votersRetry(2, other)).toBe(false);
    const t = getFixedT('en');
    expect(loadErrorText(t, gone)).toBe(en.ab.notYours);
    expect(loadErrorText(t, other)).toBe('Could not load (the server answered 500). Try again.');
  });

  it('TC-AB-23 the open app re-checks booths every 5 minutes and stops when closed', () => {
    jest.useFakeTimers();
    const stop = startBoothWatch();
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(mockRefresh).toHaveBeenLastCalledWith({ force: true });
    jest.advanceTimersByTime(BOOTH_CHECK_MS - 1);
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    expect(mockRefresh).toHaveBeenCalledTimes(2);
    jest.advanceTimersByTime(BOOTH_CHECK_MS);
    expect(mockRefresh).toHaveBeenCalledTimes(3);
    stop();
    jest.advanceTimersByTime(3 * BOOTH_CHECK_MS);
    expect(mockRefresh).toHaveBeenCalledTimes(3);
  });
});
