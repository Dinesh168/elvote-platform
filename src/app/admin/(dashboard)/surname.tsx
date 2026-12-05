/**
 * spec drive-places S1: one surname booth by booth inside the place chosen on Surnames (counts only). Its own page in the
 * Dashboard stack, so Back returns to the Surnames list exactly as it was.
 */
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { adminApi, type SurnameKind, type SurnamePlace } from '@/api/adminApi';
import { AppText, Group, LargeTitle, Row, Screen } from '@/design/components';
import { colors, spacing } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { useBoothText } from '@/features/data';
import { useActiveMembership } from '@/stores/session';
import { goBackOr } from '@/features/shell/navHistory';

const fmt = (n: number) => n.toLocaleString('en-IN');
const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
const KINDS: SurnameKind[] = ['zone', 'block', 'area', 'booth'];

export default function SurnamePage() {
  const { t } = useTranslation();
  const { boothLabel } = useBoothText();
  const mid = useActiveMembership()?.id ?? '';
  const p = useLocalSearchParams<{ surname?: string; none?: string; kind?: string; keys?: string }>();
  const surname = p.none === '1' ? null : (p.surname ?? '');
  const kind = KINDS.find((k) => k === p.kind);
  const place: SurnamePlace = kind && p.keys ? { kind, keys: p.keys.split('|').filter(Boolean) } : {};
  const q = useQuery({
    queryKey: ['surnameBooths', mid, surname ?? '', place.kind ?? '', place.keys?.join('|') ?? ''],
    queryFn: () => adminApi.surnameBooths(mid, surname, place),
    enabled: !!mid && (surname === null || !!surname),
  });
  const d = q.data;
  return (
    <Screen width="medium" back={t('asur.title')} onBack={() => goBackOr('/admin/surnames')}>
      <LargeTitle title={surname ?? t('asur.noSurname')} subtitle={d ? t('asur.totalN', { n: fmt(d.total) }) : undefined} />
      {!d ? <QueryState loading={q.isLoading} error={q.isError} err={q.error} onRetry={() => void q.refetch()} /> : !d.booths.length ? (
        <AppText variant="callout" color={colors.textSecondary} align="center" style={{ padding: spacing.xxl }}>{t('asur.none')}</AppText>
      ) : (
        <Group header={t('asur.inBooths')}>
          {d.booths.map((b, i) => (
            <Row key={b.no} title={boothLabel(b.no, b.name)} value={fmt(b.total)}
              subtitle={t('asur.boothRow', { n: fmt(b.total), met: pct(b.met, b.total), our: pct(b.our, b.total) })} last={i === d.booths.length - 1} />
          ))}
        </Group>
      )}
    </Screen>
  );
}
