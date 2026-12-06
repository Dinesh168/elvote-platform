/**
 * Volunteer Settings (spec profile-settings ST1): you (→ Profile), language, notifications, sync, polling day, switch role.
 */
import { router } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Group, LargeTitle, Row, Screen } from '@/design/components';
import { spacing } from '@/design/tokens';
import { PollingDayMe } from '@/features/pollingDay/PollingDayMe';
import { PushPrompt } from '@/features/pollingDay/PushPrompt';
import { ProfileRow } from '@/features/profile/ProfileView';
import { useAllowedLangs, useFeature } from '@/features/session/customer';
import { rolesOf } from '@/features/session/session';
import { SyncGroup } from '@/features/settings/SyncGroup';
import { ElVoteFooter } from '@/features/shell/Brand';
import { LanguageRow } from '@/features/shell/LanguageRow';
import { goBackOr } from '@/features/shell/navHistory';
import { useSession } from '@/stores/session';

export default function VolunteerSettings() {
  const { t } = useTranslation();
  const me = useSession((st) => st.me);
  const langs = useAllowedLangs();
  const langOn = useFeature('langSwitch');
  const roles = me ? rolesOf(me) : [];
  return (
    <Screen width="narrow" back={t('tabs.me')} onBack={() => goBackOr('/me')}>
      <LargeTitle title={t('side.settings')} />
      <ProfileRow />
      <View style={{ paddingHorizontal: spacing.lg }}><PushPrompt reason="messages" /></View>
      {langOn ? <Group header={t('pp.app')}><LanguageRow langs={langs} /></Group> : null}
      <SyncGroup />
      <PollingDayMe />
      {roles.length > 1 ? (
        <Group header={t('me2.account')}>
          <Row title={t('me2.switchRole')} chevron onPress={() => router.push('/choose')} last />
        </Group>
      ) : null}
      <ElVoteFooter />
    </Screen>
  );
}
