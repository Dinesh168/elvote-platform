/**
 * spec feature-switches F2: a page whose feature the super-admin switched off for this team (or for this role) shows a
 * short note instead (and the server refuses its data too). Pages reached from old links or notifications land here.
 */
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppText, LargeTitle, Screen } from '@/design/components';
import { colors, spacing } from '@/design/tokens';
import type { FeatureKey } from '@/stores/session';
import { useFeature } from './customer';

export function FeatureGate({ k, children }: { k: FeatureKey; children: ReactNode }) {
  const on = useFeature(k);
  const { t } = useTranslation();
  if (on) return <>{children}</>;
  return (
    <Screen back={t('common.back')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} width="narrow">
      <LargeTitle title={t('fs.offTitle')} />
      <AppText variant="callout" color={colors.textSecondary} style={{ paddingHorizontal: spacing.lg }}>{t('fs.offText')}</AppText>
    </Screen>
  );
}
