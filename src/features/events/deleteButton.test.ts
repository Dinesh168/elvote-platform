/** TC-DB-1 (docs/test-cases/delete-button.md). */
import { MEETING_BUTTON } from './CalendarView';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

it('TC-DB-1 Delete is red; Cancel meeting looks different', () => {
  expect(MEETING_BUTTON.delete).toBe('danger');
  expect(MEETING_BUTTON.cancel).not.toBe('danger');
  expect(MEETING_BUTTON.cancel).not.toBe(MEETING_BUTTON.delete);
});
