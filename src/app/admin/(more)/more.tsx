import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PushPrompt } from '@/features/pollingDay/PushPrompt';
import { BrandCard, ElVoteFooter } from '@/features/shell/Brand';
import { LanguageRow } from '@/features/shell/LanguageRow';
import { Group, IconSquare, LargeTitle, Row, Screen } from '@/design/components';
import { useWide } from '@/design/layout';
import { View } from 'react-native';
import { colors, spacing } from '@/design/tokens';
import { useAllowedLangs, useFeature } from '@/features/session/customer';
import { rolesOf } from '@/features/session/session';
import { useSignOut } from '@/features/session/useSignOut';
import { TeamBar } from '@/features/shell/TeamBar';
import { SyncBadge } from '@/features/sync/SyncBadge';
import { useActiveMembership, useSession } from '@/stores/session';
import { ArrivedBack } from '@/features/shell/ArrivedBack';

/** Admin Settings (D18, spec dash-menu-text S1): Zones set-up, overview, branding, language, team code, switch role, log out, delete account. */
export default function More() {
  const { t } = useTranslation();
  const m = useActiveMembership();
  const me = useSession((s) => s.me);
  const signOut = useSignOut();
  const roles = me ? rolesOf(me) : [];
  // spec accounts-access AC9: admins of several assemblies (or a whole state) get the overview.
  const adminAcs = (me?.memberships ?? []).filter((x) => x.role === 'admin' && x.status === 'approved').length;
  const wide = useWide();
  const zones = useFeature('zones');
  const langs = useAllowedLangs();
  const langOn = useFeature('langSwitch'); // spec feature-switches F1
  return (
    <Screen width="narrow" header={<><ArrivedBack /><TeamBar trailing={<SyncBadge />} /></>} trailing={<SyncBadge />}>
      <LargeTitle title={t('admin.tabs.more')} />
      <BrandCard roleLabel={t('web.roleAdmin')} />
      {/* spec message-one-page R3 */}
      <View style={{ paddingHorizontal: spacing.lg }}><PushPrompt reason="messages" /></View>
      {/* spec dash-menu-text S1: Settings = team set-up + account; Polling day, Poll, Trend, Win plan and Trace are in the side menu. */}
      {zones || adminAcs > 1 ? (
        <Group>
          {zones ? <Row title={t('admin.zones')} subtitle={m ? `${m.zoneCount} / ${m.maxZones}` : undefined} leading={<IconSquare name="grid" bg={colors.accent} />} chevron onPress={() => router.push('/admin/zones')} last={adminAcs < 2} /> : null}
          {adminAcs > 1 ? <Row title={t('overview.title')} subtitle={t('overview.count', { count: adminAcs })} leading={<IconSquare name="albums" bg={colors.accent} />} chevron onPress={() => router.push('/admin/overview')} last /> : null}
        </Group>
      ) : null}
      <Group header={t('me2.settings')}>
        <Row title={t('banner.title')} subtitle={m?.look?.bannerUrl ? t('banner.set') : t('banner.none')} leading={<IconSquare name="image" bg={colors.accent} />} chevron onPress={() => router.push('/admin/banner')} />
        {langOn ? <LanguageRow langs={langs} /> : null}
      </Group>
      <Group header={t('admin.joinCode')}>
        <Row title={t('qr.title')} subtitle={t('qr.rowSub')} leading={<IconSquare name="qr-code" bg={colors.success} />} chevron onPress={() => router.push('/admin/team-qr')} last />
      </Group>
      {wide ? null : (<>
      <Group header={t('me2.account')}>
        {roles.length > 1 ? <Row title={t('me2.switchRole')} chevron onPress={() => router.push('/choose')} /> : null}
        <Row title={t('auth.logout')} titleColor={colors.danger} leading={<IconSquare name="log-out-outline" bg={colors.danger} />} onPress={signOut.ask} last />
      </Group>
      </>)}
      <Group>
        <Row title={t('del.row')} titleColor={colors.danger} leading={<IconSquare name="trash" bg={colors.danger} />} chevron onPress={() => router.push('/delete-account')} last />
      </Group>
      <ElVoteFooter />
      {signOut.dialog}
    </Screen>
  );
}
