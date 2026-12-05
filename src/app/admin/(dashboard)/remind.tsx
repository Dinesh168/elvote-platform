/** spec message-volunteers M1: Dashboard / place page → "Quiet volunteers" opens the one Message volunteers page, quiet ones ticked. */
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { MessageVolunteers } from '@/features/messages/MessageVolunteers';
import { pageArgs } from '@/features/messages/params';

export default function RemindScreen() {
  const { t } = useTranslation();
  const a = pageArgs(useLocalSearchParams(), 'quiet');
  return <MessageVolunteers from={a.from} place={a.place} back={t('admin.tabs.dashboard')} />;
}
