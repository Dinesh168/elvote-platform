import { CalendarView } from '@/features/events/CalendarView';

/** spec booth-issues-events-colours A5/A6: team calendar for admins (schedule, edit, cancel). */
export default function AdminCalendar() {
  return <CalendarView who="admin" />;
}
