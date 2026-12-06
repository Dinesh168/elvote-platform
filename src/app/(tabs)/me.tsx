/**
 * Volunteer "Profile" tab (spec profile-settings PR1; was "Me"): own photo and name, details, my booths, Settings,
 * Sign out, Delete account. Language, sync and polling day are in Settings (/settings).
 */
import { useTranslation } from 'react-i18next';
import { Group, IconSquare, LargeTitle, Row, Screen } from '@/design/components';
import { colors } from '@/design/tokens';
import { useBooths, useBoothText } from '@/features/data';
import { ProfileView } from '@/features/profile/ProfileView';
import { ElVoteFooter } from '@/features/shell/Brand';
import { TeamBar } from '@/features/shell/TeamBar';
import { SyncBadge } from '@/features/sync/SyncBadge';

export default function MeScreen() {
  const { t } = useTranslation();
  const { boothText } = useBoothText();
  const booths = useBooths().data ?? [];
  return (
    <Screen width="narrow" header={<TeamBar trailing={<SyncBadge />} />} trailing={<SyncBadge />}>
      <LargeTitle title={t('tabs.me')} />
      <ProfileView details={booths.length ? (
        <Group header={t('me3.booths')}>
          {booths.map((b, i) => (
            <Row key={b.no} title={`${t('common.booth', { no: b.no })} · ${boothText(b.no, b.name)}`} subtitle={b.village} leading={<IconSquare name="location" bg={colors.accent} />} last={i === booths.length - 1} />
          ))}
        </Group>
      ) : null} />
      <ElVoteFooter />
    </Screen>
  );
}
