/**
 * spec volunteer-summary A1–A5: what one team member has done, in a sheet over the list it was opened from.
 * Call first; then the period switch, field work, last 14 days, booth coverage, tasks, issues, polling day, sync.
 */
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { adminApi, type SummaryRange, type VolunteerSummary } from '@/api/adminApi';
import { AppText, BarLine, Button, Card, Columns, Group, Icon, Row, SegmentedControl, Sheet } from '@/design/components';
import { themed } from '@/design/theme';
import { chart, colors, group, spacing } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { useActiveMembership } from '@/stores/session';
import { dayNum, hasWork, pct, taskWhen } from './summaryLogic';

export interface SummaryPerson { membershipId: string; name: string; mobile?: string | null }

const RANGES: SummaryRange[] = ['today', '7d', '30d', 'all'];
const RANGE_KEY: Record<SummaryRange, string> = { today: 'vsum.today', '7d': 'vsum.d7', '30d': 'vsum.d30', all: 'vsum.all' };
const LOCALE: Record<string, string> = { en: 'en-IN', hi: 'hi-IN', pa: 'pa-IN' };
const num = (n: number) => n.toLocaleString('en-IN');

export function VolunteerSummarySheet({ person, onClose }: { person: SummaryPerson; onClose: () => void }) {
  const { t } = useTranslation();
  const mid = useActiveMembership()?.id ?? '';
  const [range, setRange] = useState<SummaryRange>('7d');
  const q = useQuery({
    queryKey: ['vsum', mid, person.membershipId, range],
    queryFn: () => adminApi.volunteerSummary(mid, person.membershipId, range),
    enabled: !!mid,
  });
  const d = q.data;
  const mobile = d ? d.mobile : person.mobile;
  const footer = [mobile ? `+91 ${mobile}` : null, d?.booths.length ? t('common.booth', { no: d.booths.join(', ') }) : null].filter(Boolean).join(' · ');
  return (
    <Sheet visible title={person.name} onClose={onClose} footer={footer || undefined}>
      <View style={s.top}>
        {mobile ? (
          <Button kind="success" block icon={<Icon name="call" size={20} color={colors.textOnAccent} />} label={t('vsum.call')}
            a11yLabel={t('vsum.callName', { name: person.name })} onPress={() => void Linking.openURL(`tel:${mobile}`)} />
        ) : null}
        {d?.paused ? <AppText variant="callout" weight="semibold" color={colors.danger}>{t('vsum.disabled')}</AppText> : null}
        <SegmentedControl<SummaryRange> label={t('vsum.range')} value={range} onChange={setRange}
          options={RANGES.map((r) => ({ value: r, label: t(RANGE_KEY[r]) }))} />
      </View>
      {!d ? <QueryState loading={q.isLoading} error={q.isError} err={q.error} onRetry={() => void q.refetch()} /> : <Body d={d} now={q.dataUpdatedAt} />}
    </Sheet>
  );
}

/** `now` = when this summary was loaded (keeps render pure; "2 h ago" is relative to that). */
function Body({ d, now }: { d: VolunteerSummary; now: number }) {
  const { t, i18n } = useTranslation();
  const locale = LOCALE[i18n.language] ?? 'en-IN';
  const date = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00+05:30` : iso)
    .toLocaleDateString(locale, { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });
  const ago = (iso: string) => {
    const m = Math.round((now - Date.parse(iso)) / 60_000);
    if (m < 1) return t('vsum.now');
    if (m < 60) return t('vsum.agoMin', { n: m });
    if (m < 48 * 60) return t('vsum.agoH', { n: Math.round(m / 60) });
    return t('vsum.agoD', { n: Math.round(m / 1440) });
  };
  const w = d.work;
  const extra = ([['moved', w.moved], ['died', w.died], ['notFound', w.notFound], ['needsHelp', w.needsHelp]] as const).filter(([, n]) => n > 0);
  return (
    <View style={s.body}>
      <View style={s.lines}>
        {d.rank ? <AppText variant="callout" weight="semibold">{t('vsum.rank', { position: d.rank.position, of: d.rank.of })}</AppText> : null}
        <AppText variant="callout" color={colors.textSecondary}>
          {w.lastActiveAt ? t('vsum.lastActive', { time: ago(w.lastActiveAt) }) : t('vsum.lastActiveNever')}
        </AppText>
      </View>

      <Group header={t('vsum.work')}>
        {!hasWork(w) ? <Row title={t('vsum.noWork')} last /> : (
          <>
            <Row title={t('vsum.voters')} value={num(w.voters)} />
            <Row title={t('vsum.houses')} value={num(w.houses)} />
            <Row title={t('vsum.our')} titleColor={group.our.text} value={num(w.our)} />
            <Row title={t('vsum.target')} titleColor={group.target.text} value={num(w.target)} />
            <Row title={t('vsum.opp')} titleColor={group.opp.text} value={num(w.opp)} />
            <Row title={t('vsum.phones')} value={num(w.phones)} last={!extra.length} />
            {extra.map(([k, n], i) => <Row key={k} title={t(`vsum.${k}`)} value={num(n)} last={i === extra.length - 1} />)}
          </>
        )}
      </Group>

      <Group header={t('vsum.chart')}>
        <Columns a11yLabel={t('vsum.chartA11y')} items={d.daily.map((x) => ({ key: x.day, label: dayNum(x.day), value: x.voters }))} />
      </Group>

      {d.boothCoverage.length ? (
        <View style={s.section}>
          <AppText variant="footnote" weight="semibold" color={colors.textSecondary} style={s.head}>{t('vsum.booths')}</AppText>
          <Card>
            {d.boothCoverage.map((b) => (
              <BarLine key={b.no} label={t('vsum.boothLine', { no: b.no })} value={t('vsum.metOf', { met: num(b.met), total: num(b.total) })}
                sub={`${pct(b.met, b.total)}%`} pct={pct(b.met, b.total)} color={chart.our} />
            ))}
          </Card>
        </View>
      ) : null}

      {d.tasks.on ? (
        <View style={s.section}>
          <AppText variant="footnote" weight="semibold" color={colors.textSecondary} style={s.head}>{t('vsum.tasks')}</AppText>
          <Card>
            {d.tasks.items.length ? (
              <>
                <AppText variant="headline">{t('vsum.tasksDone', { pct: d.tasks.pct })}</AppText>
                {d.tasks.items.map((x) => {
                  const when = taskWhen(x);
                  const whenText = when.key === 'vsum.starts' ? t(when.key, { date: date(when.date) }) : when.key === 'vsum.daysLeft' ? t(when.key, { count: when.n }) : t(when.key);
                  return <BarLine key={x.id} label={x.name} value={t('vsum.metOf', { met: num(x.done), total: num(x.target) })} sub={`${x.pct}% · ${whenText}`} pct={x.pct} />;
                })}
              </>
            ) : <AppText variant="callout" color={colors.textSecondary}>{t('vsum.noTasks')}</AppText>}
          </Card>
        </View>
      ) : null}

      <Group>
        <Row title={t('vsum.issues')} subtitle={t('vsum.issueLine', { open: d.issues.open, inProgress: d.issues.inProgress, resolved: d.issues.resolved })} last />
      </Group>

      {d.pollDay ? (
        <Group header={t('vsum.pollDay')}>
          <Row title={t('vsum.marked')} value={num(d.pollDay.marked)} />
          <Row title={t('vsum.left')} value={num(d.pollDay.left)} />
          <Row title={t('vsum.stillAway')} value={num(d.pollDay.stillAway)} />
          <Row title={t('vsum.locationOff')} value={num(d.pollDay.locationOff)} last />
        </Group>
      ) : null}

      <Group header={t('vsum.reliability')}>
        <Row title={t('vsum.lastSync')} value={d.lastSyncAt ? ago(d.lastSyncAt) : t('vsum.never')} />
        <Row title={t('vsum.unsent')} value={num(d.unsent)} />
        <Row title={t('vsum.lastMessaged')} value={d.lastMessagedAt ? ago(d.lastMessagedAt) : t('vsum.never')} />
        <Row title={t('vsum.joined')} value={date(d.joinedAt)} last />
      </Group>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  top: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.md },
  body: { paddingBottom: spacing.xl },
  lines: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.xs },
  section: { marginTop: spacing.lg, paddingHorizontal: spacing.lg, gap: spacing.sm },
  head: { textTransform: 'uppercase' },
}));
