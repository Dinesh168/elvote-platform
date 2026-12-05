import { useBoothText } from '@/features/data';
import { useQuery } from '@tanstack/react-query';
import { themed } from '@/design/theme';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { TeamBanner } from '@/features/shell/TeamBanner';
import { TeamBar } from '@/features/shell/TeamBar';
import { SummaryCard } from '@/features/shell/SummaryCard';
import { SyncBadge } from '@/features/sync/SyncBadge';
import { adminApi } from '@/api/adminApi';
import { AppText, BarList, Button, ChoiceRow, Columns, DataTable, Grid, Group, groupParts, Icon, IconSquare, LargeTitle, Row, Screen, Sheet, StackedBar } from '@/design/components';
import { useWide } from '@/design/layout';
import { chart, colors, radius, spacing, web } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { activate, rolesOf } from '@/features/session/session';
import { useActiveMembership, useSession } from '@/stores/session';
import { RollStrip } from './RollStrip';
import { BoothStrength } from './BoothStrength';
import { LastResult } from '@/features/map/LastResult';

const fmt = (n: number) => n.toLocaleString('en-IN');
const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

/** Admin dashboard (A-DASH-1…6). With `booth`, the same numbers for one booth. */
export function DashboardView({ booth }: { booth?: number }) {
  const { boothText, boothLabel } = useBoothText();
  const { t } = useTranslation();
  const m = useActiveMembership();
  const me = useSession((s) => s.me);
  const [zone, setZone] = useState<string | undefined>();
  const [acSheet, setAcSheet] = useState(false);
  const wide = useWide();
  const mid = m?.id ?? '';
  const q = useQuery({ queryKey: ['dash', mid, zone ?? '', booth ?? 0], queryFn: () => adminApi.dashboard(mid, { zone, booth }), enabled: !!mid, refetchInterval: 30_000 });
  const tableQ = useQuery({ queryKey: ['boothTable', mid, zone ?? ''], queryFn: () => adminApi.boothTable(mid, zone), enabled: !!mid && !booth });
  const adminAcs = me ? rolesOf(me).filter((r) => r.mode === 'admin') : [];
  const d = q.data;
  const g = { our: t('groups.our'), target: t('groups.target'), opp: t('groups.opp') };
  const surnamesOn = m?.features?.surnames !== false;
  const pendQ = useQuery({ queryKey: ['team', mid, 'pending'], queryFn: () => adminApi.team(mid, 'pending'), enabled: !!mid && !booth });
  const [zoneSheet, setZoneSheet] = useState(false);
  const pendingN = pendQ.data?.length ?? 0;

  return (
    <Screen back={booth ? t('admin.tabs.dashboard') : undefined} header={booth ? undefined : <TeamBar trailing={<SyncBadge />} />}>
      {booth ? null : <TeamBanner editable />}
      <LargeTitle
        title={booth ? t('admin.boothDash', { no: booth }) : t('admin.tabs.dashboard')}
        subtitle={m ? (!booth && adminAcs.length > 1 ? m.partyName : `${m.partyName} · ${t('admin.acTitle', { no: m.acNo, name: m.acName })}`) : undefined}
      />
      {!booth ? <RollStrip mid={mid} /> : null}
      {!booth && adminAcs.length > 1 && !wide ? (
        <Pressable accessibilityRole="button" onPress={() => setAcSheet(true)} style={s.acSwitch}>
          <AppText variant="callout" color={colors.accent}>{t('admin.acTitle', { no: m?.acNo, name: m?.acName })}</AppText>
          <Icon name="chevron-down" size={16} color={colors.accent} />
        </Pressable>
      ) : null}

      {/* spec admin-views A1: no zone row on top; one small button picks a zone. */}
      {!booth && d && d.charts.zones.length ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${t('bmap.zone')}, ${zone ? d.charts.zones.find((z) => z.id === zone)?.name ?? '' : t('admin.allZones')}`}
          onPress={() => setZoneSheet(true)} style={s.acSwitch}>
          <AppText variant="callout" color={colors.accent}>{zone ? d.charts.zones.find((z) => z.id === zone)?.name ?? '' : t('admin.allZones')}</AppText>
          <Icon name="chevron-down" size={16} color={colors.accent} />
        </Pressable>
      ) : null}
      {!booth && d ? (
        <Sheet visible={zoneSheet} title={t('bmap.zone')} onClose={() => setZoneSheet(false)}>
          {[{ id: undefined as string | undefined, name: t('admin.allZones') }, ...d.charts.zones.map((z) => ({ id: z.id as string | undefined, name: z.name }))].map((z, i, arr) => (
            <ChoiceRow key={z.id ?? 'all'} title={z.name} selected={zone === z.id} onPress={() => { setZone(z.id); setZoneSheet(false); }} last={i === arr.length - 1} />
          ))}
        </Sheet>
      ) : null}

      {!d ? (
        <QueryState loading={q.isLoading} error={q.isError} err={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          {/* spec usability-r2 H1: one summary card like Polling day */}
          <SummaryCard
            pct={pct(d.totals.met, d.totals.total)}
            title={t('common.metOf', { met: fmt(d.totals.met), total: fmt(d.totals.total) })}
            subtitle={`${zone ? d.charts.zones.find((z) => z.id === zone)?.name ?? '' : booth ? t('common.booth', { no: booth }) : t('admin.allZones')} · ${t('admin.visitsToday', { n: fmt(d.visitedToday) })}`}
            action={booth ? undefined : t('allb.open')}
            onAction={booth ? undefined : () => router.push({ pathname: '/admin/booths-all', params: {} })}
            cells={[
              { key: 'our', value: d.charts.groups.our, label: g.our, color: chart.our },
              { key: 'target', value: d.charts.groups.target, label: g.target, color: chart.target },
              { key: 'opp', value: d.charts.groups.opp, label: t('poll.oppShort'), color: chart.opp },
              { key: 'notMet', value: d.charts.groups.notMet, label: t('admin.notMet'), color: colors.text },
            ].map((c) => (booth ? c : { ...c, onPress: () => router.push({ pathname: '/admin/booths-all', params: { focus: c.key } }) }))}
          />
          {!booth && !zone && d.yesterday ? (
            // spec map-trend Y1: yesterday at a glance
            <View style={s.yday} accessible accessibilityLabel={t('yday.a11y', { met: d.yesterday.met, ours: d.yesterday.ours, booth: d.yesterday.bestBooth ?? '-' })}>
              <AppText variant="caption" weight="bold" color={colors.textOnAccent}>{t('yday.title')}</AppText>
              <View style={s.ydayRow}>
                {[
                  { k: 'met', v: d.yesterday.met, c: d.yesterday.metChange },
                  { k: 'ours', v: d.yesterday.ours, c: d.yesterday.oursChange },
                ].map((x) => (
                  <View key={x.k} style={s.ydayCell}>
                    <AppText variant="title2" color={colors.textOnAccent} tabular>{`+${fmt(x.v)}`}</AppText>
                    <AppText variant="caption" color={colors.textOnAccent}>{`${t(`yday.${x.k}`)}${x.c === null ? '' : ` ${x.c >= 0 ? '▲' : '▼'}${Math.abs(x.c)}%`}`}</AppText>
                  </View>
                ))}
                <View style={s.ydayCell}>
                  <AppText variant="title2" color={colors.textOnAccent} tabular>{d.yesterday.bestBooth ? String(d.yesterday.bestBooth) : '–'}</AppText>
                  <AppText variant="caption" color={colors.textOnAccent}>{t('yday.best')}</AppText>
                </View>
              </View>
            </View>
          ) : null}
          {!booth ? (
            <Group header={t('yday.needsYou')}>
              {/* spec flow-fixes O1: waiting volunteer requests first: the admin acts on them from here. */}
              {pendingN ? (
                <Row title={t('asur.requests')} subtitle={t('asur.waiting', { count: pendingN })} leading={<IconSquare name="person-add" bg={colors.danger} />}
                  trailing={<View style={s.badge}><AppText variant="footnote" weight="bold" color={colors.textOnAccent}>{String(pendingN)}</AppText></View>}
                  chevron onPress={() => router.push('/admin/team')} />
              ) : null}
              <Row title={t('remind.row', { count: d.quiet?.length ?? 0 })} subtitle={t('remind.rowSub')} leading={<IconSquare name="notifications" bg={colors.iconTask} />}
                chevron onPress={() => router.push({ pathname: '/admin/message', params: { from: 'quiet' } })} />
              <Row title={t('trend.title')} subtitle={t('trend.menuSub')} leading={<IconSquare name="trending-up" bg={colors.warning} />} chevron onPress={() => router.push('/admin/trend')} />
              <Row title={t('win.title')} subtitle={t('win.rowSub')} leading={<IconSquare name="trophy" bg={colors.success} />} chevron onPress={() => router.push('/admin/win-plan')} last />
            </Group>
          ) : null}
          {!booth ? (
            <Group>
              {surnamesOn ? <Row title={t('asur.title')} subtitle={t('asur.rowSub')} leading={<IconSquare name="people-circle" bg={colors.iconGender} />} chevron onPress={() => router.push('/admin/surnames')} /> : null}
              <Row title={t('admin.housesVisited')} value={`${pct(d.totals.housesVisited, d.totals.houses)}%`} leading={<IconSquare name="home" bg={colors.iconHouse} />} last />
            </Group>
          ) : null}

          <Grid cols={2}>

          <Group header={t('admin.groups')}>
            <StackedBar a11yLabel={t('admin.groups')} parts={groupParts({ ...d.charts.groups, none: d.charts.groups.notMet }, { ...g, none: t('admin.notMet') })} />
          </Group>

          <Group header={t('admin.housesByGroup')}>
            <StackedBar a11yLabel={t('admin.housesByGroup')} parts={groupParts({ ...d.charts.houses, none: d.charts.houses.notVisited }, { ...g, none: t('admin.notVisited') })} />
          </Group>

          <Group header={t('admin.trend')}>
            <Columns a11yLabel={t('admin.trend')} items={d.charts.trend.map((x) => ({ key: x.day, label: String(Number(x.day.slice(8))), value: x.contacted }))} />
          </Group>

          {!booth ? (
            <Group header={t('admin.zonePerf')}>
              <BarList
                a11yLabel={t('admin.zonePerf')}
                max={100}
                items={[...d.charts.zones].sort((a, b) => b.pct - a.pct).map((z) => ({ key: z.id, label: z.name, value: z.pct, display: `${z.pct}%`, sub: t('admin.zoneBooths', { n: z.booths }) }))}
                onPress={(id) => setZone(id)}
              />
            </Group>
          ) : null}

          <Group header={t('admin.ages')}>
            <BarList a11yLabel={t('admin.ages')} items={[
              { key: 'ft', label: t('admin.firstTime'), value: d.charts.ages.firstTime },
              { key: 'y', label: t('admin.young'), value: d.charts.ages.young },
              { key: 'm', label: t('admin.mid'), value: d.charts.ages.mid },
              { key: 's', label: t('admin.senior'), value: d.charts.ages.senior },
            ]} />
          </Group>

          <Group header={t('admin.mobiles')}>
            <Row title={t('admin.withMobile')} value={fmt(d.totals.withMobile)} />
            <Row title={t('admin.groupMobile', { group: g.our })} value={fmt(d.totals.ourMobile)} leading={<Dot color={chart.our} />} />
            <Row title={t('admin.groupMobile', { group: g.target })} value={fmt(d.totals.targetMobile)} leading={<Dot color={chart.target} />} />
            <Row title={t('admin.groupMobile', { group: g.opp })} value={fmt(d.totals.oppMobile)} leading={<Dot color={chart.opp} />} />
            <Row title={t('admin.housesWithMobile')} value={fmt(d.totals.housesWithMobile)} last />
          </Group>

          <Group header={t('admin.gender')}>
            <Row title={t('admin.male')} value={fmt(d.totals.male)} />
            <Row title={t('admin.female')} value={fmt(d.totals.female)} />
            <Row title={t('admin.third')} value={fmt(d.totals.third)} />
            <Row title={t('admin.migrated')} value={fmt(d.totals.moved)} />
            <Row title={t('admin.helpNeeded')} value={fmt(d.totals.helpNeeded)} last />
          </Group>

          {booth ? <BoothLast mid={mid} booth={booth} /> : null}
          {booth ? <BoothStrength mid={mid} booth={booth} /> : null}
          {!booth ? (
            <Group header={t('admin.booths')}>
              <BarList a11yLabel={t('admin.strength')} items={[
                { key: 'S', label: t('admin.strong'), value: d.pollingStations.strong },
                { key: 'M', label: t('admin.moderate'), value: d.pollingStations.moderate },
                { key: 'W', label: t('admin.weak'), value: d.pollingStations.weak },
              ]} />
              <Row title={t('admin.withWorker')} value={fmt(d.pollingStations.withWorker)} />
              <Row title={t('admin.withoutWorker')} value={fmt(d.pollingStations.withoutWorker)} last />
            </Group>
          ) : null}

          {!booth && d.topWorkers.length ? (
            <Group header={t('admin.topWorkers')}>
              {d.topWorkers.map((w, i) => (
                <Row key={w.userId} title={`${i + 1}. ${w.name || t('del.deletedUser')}`} subtitle={t('admin.todayTotal', { today: w.today, total: w.contacted })} value={fmt(w.contacted)} last={i === d.topWorkers.length - 1} />
              ))}
            </Group>
          ) : null}

          </Grid>

          {!booth && tableQ.data && wide ? (
            <View style={s.tableWrap}>
              <AppText variant="headline" accessibilityRole="header" style={s.tableTitle}>{t('admin.boothTable')}</AppText>
              <DataTable
                rows={tableQ.data}
                rowKey={(b) => String(b.no)}
                initialSort={{ key: 'no', dir: 'asc' }}
                onRowPress={(b) => router.push({ pathname: '/admin/booth', params: { no: String(b.no) } })}
                rowA11y={(b) => `${t('common.booth', { no: b.no })}, ${boothText(b.no, b.name)}, ${pct(b.met, b.total)}%`}
                columns={[
                  { key: 'no', label: t('admin.col.booth'), value: (b) => b.no, flex: 0.6 },
                  { key: 'name', label: t('admin.col.name'), value: (b) => boothText(b.no, b.name), flex: 2.4 },
                  { key: 'zone', label: t('admin.col.zone'), value: (b) => b.zone ?? t('admin.noZone'), flex: 1 },
                  { key: 'met', label: t('admin.col.met'), value: (b) => b.met, render: (b) => <AppText variant="callout" tabular>{fmt(b.met)}</AppText>, align: 'right', flex: 0.9 },
                  { key: 'total', label: t('admin.col.total'), value: (b) => b.total, render: (b) => <AppText variant="callout" tabular>{fmt(b.total)}</AppText>, align: 'right', flex: 0.9 },
                  { key: 'pct', label: t('admin.col.pct'), value: (b) => pct(b.met, b.total), render: (b) => <PctCell v={pct(b.met, b.total)} />, flex: 1.6 },
                  { key: 'workers', label: t('admin.col.workers'), value: (b) => b.workers, align: 'right', flex: 0.9 },
                ]}
              />
            </View>
          ) : null}

          {!booth && tableQ.data && !wide ? (
            <Group header={t('admin.boothTable')}>
              {tableQ.data.map((b, i) => (
                <Row
                  key={b.no}
                  title={boothLabel(b.no, b.name)}
                  subtitle={`${b.zone ?? t('admin.noZone')} · ${t('admin.boothRow', { pct: pct(b.met, b.total), workers: b.workers })}`}
                  value={`${fmt(b.met)}/${fmt(b.total)}`}
                  chevron
                  onPress={() => router.push({ pathname: '/admin/booth', params: { no: String(b.no) } })}
                  last={i === tableQ.data.length - 1}
                />
              ))}
            </Group>
          ) : null}
        </>
      )}

      <Sheet visible={acSheet} title={t('auth.chooseRole')} onClose={() => setAcSheet(false)}>
        {adminAcs.map((r, i) => {
          const am = me?.memberships.find((x) => x.id === r.membershipId);
          return (
            <ChoiceRow key={r.membershipId} title={t('admin.acTitle', { no: am?.acNo, name: am?.acName })} subtitle={am?.partyName} selected={r.membershipId === mid}
              onPress={() => { setAcSheet(false); setZone(undefined); void activate(r); }} last={i === adminAcs.length - 1} />
          );
        })}
      </Sheet>
    </Screen>
  );
}

function PctCell({ v }: { v: number }) {
  return (
    <View style={s.pctCell}>
      <View style={s.pctTrack}><View style={[s.pctFill, { width: `${v}%` }]} /></View>
      <AppText variant="callout" tabular style={s.pctText}>{`${v}%`}</AppText>
    </View>
  );
}

function Dot({ color }: { color: string }) {
  return <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: color }} />;
}

const s = themed(() => StyleSheet.create({
  yday: { marginHorizontal: spacing.lg, marginTop: spacing.md, padding: spacing.lg, gap: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.accentStrong },
  ydayRow: { flexDirection: 'row' },
  ydayCell: { flex: 1 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' },
  acSwitch: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.lg, paddingTop: 4 },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: radius.full, justifyContent: 'center', backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.accent },
  tile: { flex: 1, minWidth: 0, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: 2 },
  tableWrap: { marginTop: spacing.xl },
  tableTitle: { paddingHorizontal: spacing.xxxl, paddingBottom: spacing.sm },
  tileWide: { borderWidth: 1, borderColor: web.border, paddingVertical: spacing.xl },
  pctCell: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pctTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: chart.track, overflow: 'hidden' },
  pctFill: { height: 6, borderRadius: 3, backgroundColor: chart.series },
  pctText: { width: 40, textAlign: 'right' },
}));

/** spec map-results M4: the booth's last election on its own page (same numbers as the map card). */
function BoothLast({ mid, booth }: { mid: string; booth: number }) {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ['map', mid], queryFn: () => adminApi.map(mid), enabled: !!mid, staleTime: 5 * 60_000 });
  const b = q.data?.find((x) => x.no === booth);
  if (!b) return null;
  return (
    <Group header={t('bmap.lastTitle')}>
      <View style={{ padding: spacing.lg, gap: spacing.sm }}>
        <LastResult b={b} />
        {b.contact ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <AppText variant="callout" style={{ flex: 1 }}>{t('bmap.volunteer', { name: b.contact.name })}</AppText>
            {b.contact.mobile ? <Button kind="tinted" compact label={t('bmap.call')} onPress={() => void Linking.openURL(`tel:${b.contact!.mobile}`)} /> : null}
          </View>
        ) : <AppText variant="callout" color={colors.textSecondary}>{t('bmap.noVol')}</AppText>}
      </View>
    </Group>
  );
}
