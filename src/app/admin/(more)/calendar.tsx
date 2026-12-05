import { CalendarView } from '@/features/events/CalendarView';
import { FeatureGate } from '@/features/session/FeatureGate';

/** spec booth-issues-events-colours A5/A6: team calendar for admins (schedule, edit, cancel). */
function AdminCalendarPage() {
  return <CalendarView who="admin" />;
}

/** spec feature-switches F2: switched off for this team → a short note instead. */
export default function AdminCalendar() {
  return <FeatureGate k="meetings"><AdminCalendarPage /></FeatureGate>;
}
