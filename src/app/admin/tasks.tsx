import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { themed } from '@/design/theme';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { adminApi, type Drive } from '@/api/adminApi';
import { AppText, Button, ChoiceRow, Field, Group, LargeTitle, ProgressBar, Screen, Select, Sheet } from '@/design/components';
import { MultiSelect } from '@/design/components/MultiSelect';
import { placeKinds, placeOptions, type PlaceKind } from '@/features/trend/places';
import { leftOutBooths, scopeLine } from '@/features/tasks/drivePlaces';
import { dayKey } from '@/features/events/logic';
import { useRegionalData } from '@/features/data';
import { useWide } from '@/design/layout';
import { colors, radius, spacing } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { useActiveMembership } from '@/stores/session';
import { TeamBar } from '@/features/shell/TeamBar';
import { SyncBadge } from '@/features/sync/SyncBadge';
import { ArrivedBack } from '@/features/shell/ArrivedBack';
import { DateField } from '@/features/events/DateField';

/** Task dates have no length limit (owner 2026-12-06): any day the calendar can show. */
const ANY_FROM = '2020-01-01';
const ANY_TO = '2099-12-31';

const KINDS = ['women', 'first_time', 'young', 'senior', 'target', 'our', 'migrated', 'other'] as const;
const fmt = (n: number) => n.toLocaleString('en-IN');

/** A-TASK-1/2: drives with targeted vs completed, status and days left; create a drive. */
export default function Tasks() {
  const { t } = useTranslation();
  const wide = useWide();
  const m = useActiveMembership();
  const mid = m?.id ?? '';
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['drives', mid], queryFn: () => adminApi.drives(mid), enabled: !!mid });
  const [creating, setCreating] = useState(false);
  const name = (d: Drive) => (d.kind === 'other' ? d.name : t(`admin.kinds.${d.kind}`));

  return (
    <Screen width="medium" header={<><ArrivedBack /><TeamBar trailing={<Button kind="plain" compact label={`+ ${t('admin.newDrive')}`} onPress={() => setCreating(true)} />} /></>} trailing={<Button kind={wide ? 'filled' : 'plain'} compact label={`+ ${t('admin.newDrive')}`} onPress={() => setCreating(true)} />}>
      <LargeTitle title={t('admin.drives')} subtitle={m ? t('admin.acTitle', { no: m.acNo, name: m.acName }) : undefined} />
      {!q.data ? (
        <QueryState loading={q.isLoading} error={q.isError} err={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <Group>
          {q.data.map((d, i) => (
            <Pressable key={d.id} accessibilityRole="button" accessibilityLabel={`${name(d)}, ${d.pct}%`} onPress={() => router.push({ pathname: '/admin/task', params: { id: d.id } })} style={({ pressed }) => [s.drive, i < q.data.length - 1 && s.divider, pressed && { backgroundColor: colors.pressed }]}>
              <View style={s.head}>
                <AppText variant="headline" style={s.flex}>{name(d)}</AppText>
                <View style={[s.badge, d.status === 'ongoing' ? s.on : d.status === 'completed' ? s.done : null]}>
                  <AppText variant="caption" weight="semibold" color={d.status === 'ongoing' ? colors.accent : colors.textSecondary}>{t(`admin.status.${d.status}`)}</AppText>
                </View>
              </View>
              {/* spec drive-places D2: what the task was set for */}
              <AppText variant="callout" color={colors.textSecondary} numberOfLines={1}>{scopeLine(t, d.scopeKind ?? d.scope, d.scopeNames ?? [])}</AppText>
              <AppText variant="callout" color={colors.textSecondary}>
                {`${d.startsOn} → ${d.endsOn}${d.status === 'ongoing' ? ` · ${t('admin.daysLeft', { n: d.daysLeft })}` : ''}`}
              </AppText>
              <ProgressBar value={d.targeted ? d.completed / d.targeted : 0} />
              <AppText variant="callout" tabular>{`${t('admin.targetedDone', { completed: fmt(d.completed), targeted: fmt(d.targeted) })} · ${d.pct}%`}</AppText>
            </Pressable>
          ))}
        </Group>
      )}

      {/* spec dec06-fixes I1b: a task opens its own page (/admin/task) */}
      {creating ? <NewDrive mid={mid} onDone={() => { setCreating(false); void qc.invalidateQueries({ queryKey: ['drives', mid] }); }} /> : null}
    </Screen>
  );
}

function NewDrive({ mid, onDone }: { mid: string; onDone: () => void }) {
  const { t } = useTranslation();
  const regional = useRegionalData();
  // spec drive-places D1: Whole assembly · Zones · Blocks · Areas · Booths (only kinds this assembly has); tick several.
  const placesQ = useQuery({ queryKey: ['places', mid], queryFn: () => adminApi.places(mid), enabled: !!mid });
  const [kind, setKind] = useState<(typeof KINDS)[number]>('women');
  const [custom, setCustom] = useState('');
  const today = dayKey(new Date());
  const [start, setStart] = useState(() => dayKey(new Date()));
  const [end, setEnd] = useState(() => dayKey(new Date(Date.now() + 14 * 86_400_000)));
  const [where, setWhere] = useState<PlaceKind>('assembly');
  const [picks, setPicks] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ leftOut: number[] } | null>(null);
  const [step, setStep] = useState<'kind' | 'details'>('kind');
  const kinds = placeKinds(placesQ.data);
  // D3: booths a running task of this type already covers for these dates (greyed; left out on save).
  const datesOk = /^\d{4}-\d{2}-\d{2}$/.test(start) && /^\d{4}-\d{2}-\d{2}$/.test(end) && end >= start;
  const covQ = useQuery({
    queryKey: ['driveCovered', mid, kind, custom.trim(), start, end],
    queryFn: () => adminApi.coveredBooths(mid, { kind, customName: kind === 'other' ? custom.trim() : undefined, startsOn: start, endsOn: end }),
    enabled: !!mid && datesOk && (kind !== 'other' || custom.trim().length >= 2),
  });
  const covered = covQ.data?.booths ?? [];
  const covMap = new Map(covered.map((c) => [String(c.no), c]));
  const options = placeOptions(placesQ.data, where, regional).map((o) => {
    const c = where === 'booth' ? covMap.get(o.value) : undefined;
    return { ...o, label: o.value === 'none' ? t('trend.noZone') : c ? `${o.label} · ${t('admin.coveredBy', { task: c.task, end: c.endsOn })}` : o.label };
  });
  const willLeave = where === 'booth' ? leftOutBooths(picks, covered) : where === 'assembly' ? covered.map((c) => c.no) : [];
  const SCOPE: Record<PlaceKind, 'all' | 'zones' | 'blocks' | 'areas' | 'booths'> = { assembly: 'all', zone: 'zones', block: 'blocks', area: 'areas', booth: 'booths' };
  const save = () => {
    setError(null);
    const scope = SCOPE[where];
    const keep = where === 'booth' ? picks.filter((p) => !covMap.has(p)) : picks;
    adminApi.createDrive(mid, {
      kind, customName: kind === 'other' ? custom.trim() : undefined, startsOn: start, endsOn: end, scope,
      zoneIds: scope === 'zones' ? picks : undefined, blocks: scope === 'blocks' ? picks : undefined, areas: scope === 'areas' ? picks : undefined,
      booths: scope === 'booths' ? keep.map(Number) : undefined,
    }).then((r) => (r.leftOut.length || willLeave.length ? setResult({ leftOut: [...new Set([...willLeave, ...r.leftOut])] }) : onDone()), (e: Error) => setError(e.message));
  };
  const noneLeft = where === 'booth' && picks.length > 0 && picks.every((p) => covMap.has(p));

  return (
    <Sheet visible title={t('admin.newDrive')} onClose={onDone}>
      {result ? (
        <View style={s.form}>
          <AppText variant="headline" accessibilityRole="alert">{t('admin.driveCreated')}</AppText>
          <AppText variant="callout" color={colors.textSecondary}>{t('admin.leftOut', { count: result.leftOut.length, booths: result.leftOut.join(', ') })}</AppText>
          <Button label={t('common.done')} onPress={onDone} />
        </View>
      ) : step === 'kind' ? (
        KINDS.map((k, i) => <ChoiceRow key={k} title={t(`admin.kinds.${k}`)} selected={k === kind} onPress={() => { setKind(k); setStep('details'); }} last={i === KINDS.length - 1} />)
      ) : (
        <View style={s.form}>
          <AppText variant="headline">{t(`admin.kinds.${kind}`)}</AppText>
          {kind === 'other' ? <Field label={t('admin.driveName')} value={custom} onChangeText={setCustom} /> : null}
          <View style={s.row}>
            {/* owner 2026-12-06: dates are picked on a calendar, never typed */}
            {/* owner 2026-12-06: no length limit; the admin decides (End is never before Start) */}
            <View style={s.flex}><DateField label={t('admin.start')} value={start} today={today} min={ANY_FROM} max={ANY_TO}
              onChange={(x) => { setStart(x); if (end < x) setEnd(x); }} /></View>
            <View style={s.flex}><DateField label={t('admin.end')} value={end} today={today} min={start} max={ANY_TO} onChange={setEnd} /></View>
          </View>
          <Select<PlaceKind> label={t('admin.where')} value={where} onChange={(v) => { setWhere(v); setPicks([]); }}
            options={kinds.map((k) => ({ value: k, label: t(`trend.kind.${k}`) }))} />
          {where !== 'assembly' ? (
            <MultiSelect label={t(`trend.pick.${where}`)} placeholder={t(`trend.pick.${where}`)} options={options} values={picks} onChange={setPicks}
              doneLabel={(n) => t('mv.doneN', { n })} allLabel={t('mv.selectAll')} moreLabel={(n) => t('mv.more', { n })} />
          ) : null}
          {willLeave.length ? <AppText variant="footnote" color={colors.warning}>{t('admin.leftOutSoon', { count: willLeave.length })}</AppText> : null}
          {noneLeft ? <AppText variant="footnote" color={colors.danger}>{t('admin.allCovered')}</AppText> : null}
          {error ? <AppText variant="footnote" color={colors.danger}>{error}</AppText> : null}
          <Button label={t('admin.create')} disabled={(kind === 'other' && custom.trim().length < 2) || (where !== 'assembly' && !picks.length) || noneLeft || !datesOk} onPress={save} />
        </View>
      )}
    </Sheet>
  );
}

const s = themed(() => StyleSheet.create({
  drive: { padding: spacing.lg, gap: 6, backgroundColor: colors.surface },
  divider: { borderBottomWidth: 0.5, borderBottomColor: colors.separator },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.full, backgroundColor: colors.fill },
  on: { backgroundColor: colors.accentTint },
  done: { backgroundColor: colors.fill },
  form: { padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minWidth: 56, height: 40, paddingHorizontal: spacing.md, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill },
  chipOn: { backgroundColor: colors.accent },
}));
