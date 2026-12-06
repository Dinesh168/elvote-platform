import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PushPrompt } from '@/features/pollingDay/PushPrompt';
import { ElVoteFooter } from '@/features/shell/Brand';
import { ProfileRow } from '@/features/profile/ProfileView';
import { SyncGroup } from '@/features/settings/SyncGroup';
import { LanguageRow } from '@/features/shell/LanguageRow';
import { Group, IconSquare, LargeTitle, Row, Screen } from '@/design/components';
import { View } from 'react-native';
import { colors, spacing } from '@/design/tokens';
import { useAllowedLangs, useFeature } from '@/features/session/customer';
import { rolesOf } from '@/features/session/session';
import { TeamBar } from '@/features/shell/TeamBar';
import { SyncBadge } from '@/features/sync/SyncBadge';
import { useActiveMembership, useSession } from '@/stores/session';
import { ArrivedBack } from '@/features/shell/ArrivedBack';

/** Admin Settings (spec profile-settings ST1): you (→ Profile), team set-up, language, notifications, sync, switch role. */
export default function More() {
  const { t } = useTranslation();
  const m = useActiveMembership();
  const me = useSession((s) => s.me);
  const roles = me ? rolesOf(me) : [];
  // spec accounts-access AC9: admins of several assemblies (or a whole state) get the overview.
  const adminAcs = (me?.memberships ?? []).filter((x) => x.role === 'admin' && x.status === 'approved').length;
  const zones = useFeature('zones');
  const langs = useAllowedLangs();
  const langOn = useFeature('langSwitch'); // spec feature-switches F1
  return (
    <Screen width="narrow" header={<><ArrivedBack /><TeamBar trailing={<SyncBadge />} /></>} trailing={<SyncBadge />}>
      <LargeTitle title={t('admin.tabs.more')} />
      <ProfileRow />
      {/* spec message-one-page R3 */}
      <View style={{ paddingHorizontal: spacing.lg }}><PushPrompt reason="messages" /></View>
      {/* spec dash-menu-text S1: Settings = team set-up + account; Polling day, Poll, Trend, Win plan and Trace are in the side menu. */}
      {/* spec profile-settings ST1: Team set-up, App (language), Sync, Account. Sign out / delete account are on Profile. */}
      <Group header={t('pp.teamSetup')}>
        {zones ? <Row title={t('admin.zones')} subtitle={m ? `${m.zoneCount} / ${m.maxZones}` : undefined} leading={<IconSquare name="grid" bg={colors.accent} />} chevron onPress={() => router.push('/admin/zones')} /> : null}
        {adminAcs > 1 ? <Row title={t('overview.title')} subtitle={t('overview.count', { count: adminAcs })} leading={<IconSquare name="albums" bg={colors.accent} />} chevron onPress={() => router.push('/admin/overview')} /> : null}
        <Row title={t('banner.title')} subtitle={m?.look?.bannerUrl ? t('banner.set') : t('banner.none')} leading={<IconSquare name="image" bg={colors.accent} />} chevron onPress={() => router.push('/admin/banner')} />
        <Row title={t('qr.title')} subtitle={t('qr.rowSub')} leading={<IconSquare name="qr-code" bg={colors.success} />} chevron onPress={() => router.push('/admin/team-qr')} last />
      </Group>
      {langOn ? <Group header={t('pp.app')}><LanguageRow langs={langs} /></Group> : null}
      <SyncGroup />
      {roles.length > 1 ? (
        <Group header={t('me2.account')}>
          <Row title={t('me2.switchRole')} chevron onPress={() => router.push('/choose')} last />
        </Group>
      ) : null}
      <ElVoteFooter />
    </Screen>
  );
}
