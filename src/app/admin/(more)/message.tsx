/** spec message-volunteers M1: Team → "Send message" (whole team ticked); also opened from place pages with ?from=place&view=&key=&booth=. */
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { MessageVolunteers } from '@/features/messages/MessageVolunteers';
import { pageArgs } from '@/features/messages/params';

export default function MessagePage() {
  const { t } = useTranslation();
  const a = pageArgs(useLocalSearchParams(), 'team');
  return <MessageVolunteers from={a.from} place={a.place} back={a.from === 'team' ? t('admin.tabs.team') : t('common.back')} />;
}
