import { CalendarView } from '@/features/events/CalendarView';

/** spec booth-issues-events-colours V3: events of the volunteer's area (read only). */
export default function Calendar() {
  return <CalendarView who="volunteer" />;
}
