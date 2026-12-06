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
import { groupsAt, levelOptions, levelsFor, onlyRows, sortGroups, type Level, type TaskSort } from '@/features/tasks/drill';
import { PlaceCard } from '@/design/components/PlaceCard';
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
  // spec task-visits V3: + See by Volunteer (each person's visits for this task)
  const [seeBy, setSeeBy] = useState<Level | 'volunteer' | null>(null);
  const byVol = seeBy === 'volunteer';
  const level: Level | undefined = !byVol && seeBy && levels.includes(seeBy as Level) ? (seeBy as Level) : levels[0];
  const [picks, setPicks] = useState<string[]>([]);
  const [sort, setSort] = useState<TaskSort>('least');
  const [deleting, setDeleting] = useState(false);
  const noName = t('trend.noZone');
  // spec dec06-fixes R4: "Only in" lists the places of the chosen "See by" level (zones for Zone, areas for Area …)
  const opts = useMemo(() => (level ? levelOptions(booths, level, noName) : []), [booths, level, noName]);
  const shownPicks = picks.filter((p) => opts.some((o) => o.key === p));
  const rows = level ? sortGroups(onlyRows(groupsAt(booths, level, noName), shownPicks), sort) : [];
  const done = rows.reduce((a, b) => a + b.completed, 0);
  const of = rows.reduce((a, b) => a + b.targeted, 0);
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
              {levels.length > 1 || d.byVolunteer ? (
                <SegmentedControl<Level | 'volunteer'> label={t('tpage.seeBy')} value={byVol ? 'volunteer' : level} onChange={(v) => { setSeeBy(v); setPicks([]); }}
                  options={[...levels.map((l) => ({ value: l as Level | 'volunteer', label: t(`tdrill.${l}`) })), ...(d.byVolunteer ? [{ value: 'volunteer' as const, label: t('tpage.byVolunteer') }] : [])]} />
              ) : null}
              {opts.length && !byVol ? (
                <MultiSelect label={t('tpage.onlyIn')} placeholder={t('tpage.allOf', { what: t(`tdrill.${level}`) })} values={shownPicks} onChange={setPicks}
                  options={opts.map((o) => ({ value: o.key, label: o.label, num: o.targeted }))}
                  doneLabel={(n) => t('mv.doneN', { n })} allLabel={t('mv.selectAll')} moreLabel={(n) => t('mv.more', { n })} />
              ) : null}
              {byVol ? null : <SegmentedControl<TaskSort> label={t('tpage.sort')} value={sort} onChange={setSort}
                options={(['least', 'most', 'name'] as const).map((x) => ({ value: x, label: t(`tpage.sort_${x}`) }))} />}
            </View>
          ) : null}
          <Group header={byVol ? `${t('tpage.byVolunteer')} · ${d.byVolunteer?.length ?? 0}` : level ? `${t(`tdrill.${level}`)} · ${rows.length}` : undefined}>
            {byVol ? (
              (d.byVolunteer ?? []).length ? (d.byVolunteer ?? []).map((v, i, all) => (
                <PlaceCard key={v.userId} title={v.name} pct={fmt(v.visits)} last={i === all.length - 1}
                  line2={t('tpage.volLine', { n: fmt(v.visits), share: d.completed ? Math.round((v.visits / d.completed) * 100) : 0 })} />
              )) : <AppText variant="callout" color={colors.textSecondary} style={{ padding: spacing.lg }}>{t('tpage.noVisits')}</AppText>
            ) : booths.length ? (
              rows.map((g, i) => {
                const isBooth = level === 'booth';
                return (
                  <PlaceCard key={g.key || '-'} no={isBooth ? g.key : undefined} title={isBooth ? g.label.split(' · ').slice(1).join(' · ') || g.label : g.label}
                    pct={`${g.pct}%`} line2={t('admin.targetedDone', { completed: fmt(g.completed), targeted: fmt(g.targeted) })} last={i === rows.length - 1}>
                    <ProgressBar value={g.targeted ? g.completed / g.targeted : 0} />
                  </PlaceCard>
                );
              })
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
