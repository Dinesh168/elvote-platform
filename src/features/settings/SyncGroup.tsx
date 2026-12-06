/**
 * Sync in Settings (spec profile-settings H5/ST1; was on Me): mode, waiting / sent, Sync now, and changes that need
 * attention (retry / dismiss). The header shows a pill only while work is waiting.
 */
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, Group, IconSquare, Row } from '@/design/components';
import { themed } from '@/design/theme';
import { colors } from '@/design/tokens';
import { syncNow } from '@/features/data';
import { useSyncStatus } from '@/features/sync/SyncStatus';
import { localeOf } from '@/i18n';
import { useOutbox } from '@/stores/outbox';

export function SyncGroup() {
  const { t, i18n } = useTranslation();
  const pending = useOutbox((x) => x.items.length);
  const draining = useOutbox((x) => x.draining);
  const problems = useOutbox((x) => x.problems);
  const lastSyncedAt = useOutbox((x) => x.lastSyncedAt);
  const sync = useSyncStatus();
  const when = (iso: string) => new Date(iso).toLocaleString(localeOf(i18n.language), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  return (
    <>
      <Group header={t('me3.sync')} footer={t(`sync.modeHint.${sync.cfg.mode}`, { n: sync.cfg.minutes })}>
        <Row title={t(`sync.mode.${sync.cfg.mode}`, { n: sync.cfg.minutes })} subtitle={t('sync.modeSetBy')} leading={<IconSquare name="swap-vertical" bg={colors.accent} />} />
        <Row title={pending ? t('me3.pending', { n: pending }) : t('me3.synced')} subtitle={`${t('sync.lastSync')}: ${lastSyncedAt ? when(lastSyncedAt) : t('sync.never')}`}
          leading={<IconSquare name={pending ? 'cloud-upload' : 'cloud-done'} bg={pending ? colors.iconTask : colors.success} />} />
        <Row title={t('me3.syncNow')} titleColor={colors.accent} onPress={draining ? undefined : () => void syncNow()} last />
      </Group>
      {problems.length ? (
        <Group header={t('sync.attentionTitle')} footer={t('sync.attentionHint')}>
          {problems.map((p, i) => (
            <Row key={p.write.id} title={`${t('common.booth', { no: p.write.booth ?? '—' })} · ${Object.keys(p.write.patch).join(', ')}`}
              subtitle={`${t(`sync.reason.${p.code}`, { defaultValue: p.message || t('sync.reason.error') })} · ${when(p.write.at)}`}
              leading={<IconSquare name="alert-circle" bg={colors.danger} />} last={i === problems.length - 1}
              trailing={
                <View style={s.probBtns}>
                  <Button kind="tinted" compact label={t('sync.retry')} onPress={() => { useOutbox.getState().retryProblem(p.write.id); void syncNow(); }} />
                  <Button kind="plain" compact label={t('sync.dismiss')} onPress={() => useOutbox.getState().dismissProblem(p.write.id)} />
                </View>
              } />
          ))}
        </Group>
      ) : null}
    </>
  );
}

const s = themed(() => StyleSheet.create({ probBtns: { flexDirection: 'row', gap: 4 } }));
