/**
 * Admin Profile (spec profile-settings PR1; was spec admin-fixes-r1 A5): own photo and name, details, Settings,
 * Sign out, Delete account. Opened from the header person and the top of the side menu.
 */
import { useTranslation } from 'react-i18next';
import { LargeTitle, Screen } from '@/design/components';
import { ProfileView } from '@/features/profile/ProfileView';
import { ElVoteFooter } from '@/features/shell/Brand';

export default function AdminProfile() {
  const { t } = useTranslation();
  return (
    <Screen back={t('admin.tabs.dashboard')} width="narrow">
      <LargeTitle title={t('pp.title')} />
      <ProfileView />
      <ElVoteFooter />
    </Screen>
  );
}
