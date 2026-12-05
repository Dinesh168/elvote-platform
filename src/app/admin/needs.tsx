/**
 * spec message-one-page N1: "Needs you today" (from the side menu): booths where nobody went out today, and quiet
 * volunteers. Each opens what it opened on the dashboard before.
 */
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { adminApi } from '@/api/adminApi';
import { AppText, Group, IconSquare, LargeTitle, Row, Screen } from '@/design/components';
import { colors, spacing } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { useAllBoothStats } from '@/features/easy/admin/scope';
import { needsCount } from '@/features/easy/logic';
import { useActiveMembership } from '@/stores/session';
import { FeatureGate } from '@/features/session/FeatureGate';
import { goBackOr } from '@/features/shell/navHistory';

function NeedsPagePage() {
  const { t } = useTranslation();
  const mid = useActiveMembership()?.id ?? '';
  const bq = useAllBoothStats();
  const dq = useQuery({ queryKey: ['dash', mid, '', 0], queryFn: () => adminApi.dashboard(mid, {}), enabled: !!mid });
  const ready = !!bq.data && !!dq.data;
  const n = needsCount(bq.data?.booths ?? [], dq.data?.quiet?.length ?? 0);
  return (
    <Screen back={t('common.back')} onBack={() => goBackOr('/admin/dashboard')} width="narrow">
      <LargeTitle title={t('side.needs')} />
      {!ready ? (
        <QueryState loading={bq.isLoading || dq.isLoading} error={bq.isError || dq.isError} err={bq.error ?? dq.error} onRetry={() => { void bq.refetch(); void dq.refetch(); }} />
      ) : !n.total ? (
        <AppText variant="callout" color={colors.textSecondary} align="center" style={{ padding: spacing.xxl }}>{t('side.needsNone')}</AppText>
      ) : (
        <Group>
          {n.nobody ? (
            <Row title={t('easy.nobodyOut', { n: n.nobody })} leading={<IconSquare name="alert-circle" bg={colors.danger} />} chevron last={!n.quiet}
              onPress={() => router.push({ pathname: '/admin/booths' as never, params: { metric: 'metToday', sort: 'low', from: t('side.needs') } })} />
          ) : null}
          {n.quiet ? (
            <Row title={t('easy.quietVols', { n: n.quiet })} leading={<IconSquare name="people" bg={colors.warning} />} chevron last
              onPress={() => router.push({ pathname: '/admin/message', params: { from: 'quiet' } })} />
          ) : null}
        </Group>
      )}
    </Screen>
  );
}

/** spec feature-switches F2: switched off for this team → a short note instead. */
export default function NeedsPage() {
  return <FeatureGate k="needs"><NeedsPagePage /></FeatureGate>;
}
