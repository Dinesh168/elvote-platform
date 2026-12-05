/**
 * spec message-one-page R1: the one "Message volunteers" page — Team → Send message (whole team ticked), Needs you today →
 * Quiet volunteers (quiet ones ticked), place pages (that place ticked). It sits outside the tab stacks, so Back returns
 * to the page it was opened from.
 */
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { MessageVolunteers } from '@/features/messages/MessageVolunteers';
import { pageArgs } from '@/features/messages/params';
import { FeatureGate } from '@/features/session/FeatureGate';

function MessagePagePage() {
  const { t } = useTranslation();
  const a = pageArgs(useLocalSearchParams(), 'team');
  const back = a.from === 'team' ? t('admin.tabs.team') : a.from === 'quiet' ? t('side.needs') : t('common.back');
  return <MessageVolunteers from={a.from} place={a.place} back={back} />;
}

/** spec feature-switches F2: switched off for this team → a short note instead. */
export default function MessagePage() {
  return <FeatureGate k="messages"><MessagePagePage /></FeatureGate>;
}
