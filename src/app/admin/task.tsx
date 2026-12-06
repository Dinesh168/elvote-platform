/**
 * spec dec06-fixes I1b: one task's progress on its own page. The admin chooses how to see it: See by zone / block /
 * area / booth, Only in any zones / blocks / areas, and the order. Every row shows % with done / targeted.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { adminApi } from '@/api/adminApi';
import { AppText, BarList, Group, LargeTitle, ProgressBar, Row, Screen, SegmentedControl } from '@/design/components';
import { ConfirmDialog } from '@/design/components/ConfirmDialog';
import { MultiSelect } from '@/design/components/MultiSelect';
import { colors, spacing } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { goBackOr } from '@/features/shell/navHistory';
import { groupsAt, levelsFor, onlyIn, placeOptions, sortGroups, type Level, type TaskSort } from '@/features/tasks/drill';
import { useActiveMembership } from '@/stores/session';

const fmt = (n: number) => n.toLocaleString('en-IN');

export default function TaskPage() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const mid = useActiveMembership()?.id ?? '';
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['drives', mid], queryFn: () => adminApi.drives(mid), enabled: !!mid });
  const d = q.data?.find((x) => x.id === id);
  const booths = useMemo(() => d?.byBooth ?? [], [d]);
  const levels = useMemo(() => levelsFor(d?.scopeKind, booths), [d?.scopeKind, booths]);
  const [seeBy, setSeeBy] = useState<Level | null>(null);
  const level = seeBy && levels.includes(seeBy) ? seeBy : levels[0];
  const [picks, setPicks] = useState<string[]>([]);
  const [sort, setSort] = useState<TaskSort>('least');
  const [deleting, setDeleting] = useState(false);
  const noName = t('trend.noZone');
  const opts = useMemo(() => (level ? placeOptions(booths, levels, level, noName) : []), [booths, levels, level, noName]);
  const shownPicks = picks.filter((p) => opts.some((o) => o.value === p));
  const inside = onlyIn(booths, shownPicks);
  const rows = level ? sortGroups(groupsAt(inside, level, noName), sort) : [];
  const done = inside.reduce((a, b) => a + b.completed, 0);
  const of = inside.reduce((a, b) => a + b.targeted, 0);
  const pct = of ? Math.round((done / of) * 1000) / 10 : 0;

  return (
    <Screen back={t('admin.tabs.tasks')} onBack={() => goBackOr('/admin/tasks')} width="medium">
      {!d ? (
        <QueryState loading={q.isLoading} error={q.isError} err={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <LargeTitle title={d.name} subtitle={`${d.startsOn} → ${d.endsOn} · ${t(`admin.status.${d.status}`)}${d.status === 'ongoing' ? ` · ${t('admin.daysLeft', { n: d.daysLeft })}` : ''}`} />
          <View style={s.pad}>
            <ProgressBar value={of ? done / of : 0} />
            <AppText variant="headline" tabular>{`${pct}% · ${t('admin.targetedDone', { completed: fmt(done), targeted: fmt(of) })}`}</AppText>
            {shownPicks.length ? <AppText variant="footnote" color={colors.textSecondary}>{t('tpage.inPicked', { n: shownPicks.length })}</AppText> : null}
          </View>
          {booths.length ? (
            <View style={s.pad}>
              {levels.length > 1 ? (
                <SegmentedControl<Level> label={t('tpage.seeBy')} value={level} onChange={(v) => setSeeBy(v)}
                  options={levels.map((l) => ({ value: l, label: t(`tdrill.${l}`) }))} />
              ) : null}
              {opts.length ? (
                <MultiSelect label={t('tpage.onlyIn')} placeholder={t('tpage.everywhere')} values={shownPicks} onChange={setPicks}
                  options={opts.map((o) => ({ value: o.value, label: o.label, tag: t(`tdrill.one.${o.level}`), num: o.targeted }))}
                  doneLabel={(n) => t('mv.doneN', { n })} allLabel={t('mv.selectAll')} moreLabel={(n) => t('mv.more', { n })} />
              ) : null}
              <SegmentedControl<TaskSort> label={t('tpage.sort')} value={sort} onChange={setSort}
                options={(['least', 'most', 'name'] as const).map((x) => ({ value: x, label: t(`tpage.sort_${x}`) }))} />
            </View>
          ) : null}
          <Group header={level ? `${t(`tdrill.${level}`)} · ${rows.length}` : undefined}>
            {booths.length ? (
              <BarList a11yLabel={`${d.name}: ${level ? t(`tdrill.${level}`) : ''}`} max={100}
                items={rows.map((g) => ({ key: g.key || '-', label: g.label, value: g.pct, display: `${g.pct}% · ${fmt(g.completed)}/${fmt(g.targeted)}` }))} />
            ) : (
              <BarList a11yLabel={d.name} max={100} items={d.byZone.map((z) => ({ key: z.zone, label: z.zone, value: z.pct, display: `${z.pct}% · ${fmt(z.completed)}/${fmt(z.targeted)}` }))} />
            )}
          </Group>
          <Group>
            <Row title={t('admin.deleteDrive')} titleColor={colors.danger} last onPress={() => setDeleting(true)} />
          </Group>
          <ConfirmDialog visible={deleting} title={t('tpage.deleteTitle', { name: d.name })} message={t('tpage.deleteText')} onDismiss={() => setDeleting(false)}
            actions={[
              { label: t('common.cancel'), style: 'cancel', onPress: () => setDeleting(false) },
              { label: t('admin.deleteDrive'), style: 'destructive', onPress: () => {
                setDeleting(false);
                void adminApi.deleteDrive(mid, d.id).then(() => { void qc.invalidateQueries({ queryKey: ['drives', mid] }); router.replace('/admin/tasks'); });
              } },
            ]} />
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({ pad: { paddingHorizontal: spacing.lg, gap: spacing.md, marginBottom: spacing.md } });
