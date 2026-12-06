import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { adminApi, type BoothGroup, type Strength, type Trend, type TrendChild, type TrendLevel, type TrendYear } from '@/api/adminApi';
import { AppText, Button, Group, IconSquare, LargeTitle, PartyShare, PartyTrend, ProgressBar, Row, Screen, SegmentedControl, Select } from '@/design/components';
import { MultiSelect } from '@/design/components/MultiSelect';
import { themed } from '@/design/theme';
import { chart, colors, group, radius, spacing } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { useRegionalData } from '@/features/data';
import { isLight, partyColour } from '@/features/trend/partyColours';
import { bottomRows, nextLevel, placeKinds, placeOptions, strengthCounts, type PlaceKind } from '@/features/trend/places';
import { useActiveMembership } from '@/stores/session';
import { PlaceCard } from '@/design/components/PlaceCard';

const fmt = (n: number) => n.toLocaleString('en-IN');
const groupColor = (g: BoothGroup | null | undefined) => (g === 'safe' ? colors.success : g === 'tough' ? colors.danger : colors.warning);
const LEVELS: TrendLevel[] = ['assembly', 'zone', 'block', 'area', 'booth', 'village'];
/** spec trend-multi S3: the Map's Strong / Moderate / Weak names and colours. */
const STRENGTHS: Strength[] = ['S', 'M', 'W'];
const SNAME: Record<Strength, string> = { S: 'strong', M: 'moderate', W: 'weak' };
const SCOLOR: Record<Strength, string> = { S: chart.our, M: chart.target, W: chart.opp };

/**
 * Admin → Trend (spec map-trend T3/T5; spec trend-meetings-places A5/A6): past results of the admin's own assembly.
 * On the Trend tab two drop-downs pick the place (Whole assembly / Zone / Block / Area / Booth, then which one) and the
 * page updates in place; tapping a row goes one level down, Back goes up. Results are loaded by the super-admin.
 */
export default function TrendScreen() {
  const { t } = useTranslation();
  const m = useActiveMembership();
  const mid = m?.id ?? '';
  const p = useLocalSearchParams<{ level?: TrendLevel; key?: string; party?: string; back?: string; year?: string }>();
  const regional = useRegionalData();
  const root = !p.level || !LEVELS.includes(p.level); // the Trend tab itself: drop-downs; a pushed page: one fixed place
  const [kind, setKind] = useState<PlaceKind>('assembly');
  const [picks, setPicks] = useState<string[]>([]);
  const [grp, setGrp] = useState<Strength | null>(null); // spec trend-multi S1: picked by a Strong / Moderate / Weak chip
  const [only, setOnly] = useState<Strength | 'all'>('all'); // S2: filter of the booth list
  const [party, setParty] = useState<string | undefined>(p.party);
  // spec trend-years Y1: one year, or the comparison (default)
  const [year, setYear] = useState<number | undefined>(p.year ? Number(p.year) || undefined : undefined);
  // spec trend-multi T1/T2: tick one or more places of the chosen kind; the page shows them combined.
  const chosen = root && kind !== 'assembly' && picks.length > 0;
  const level: TrendLevel = root ? (chosen ? kind : 'assembly') : p.level!;
  const key = root ? (chosen && picks.length === 1 ? picks[0] : undefined) : p.key;
  const keys = root && chosen && picks.length > 1 ? [...picks].sort() : undefined;
  // The whole-assembly answer carries the drop-down lists; it stays loaded while a place is shown.
  const baseQ = useQuery({ queryKey: ['trend', mid, 'assembly', '', party ?? '', year ?? 'cmp'], queryFn: () => adminApi.trend(mid, { level: 'assembly', party, year }), enabled: !!mid });
  const placeQ = useQuery({ queryKey: ['trend', mid, level, key ?? '', keys?.join('|') ?? '', party ?? '', year ?? 'cmp'], queryFn: () => adminApi.trend(mid, { level, key, keys, party, year }), enabled: !!mid && (!root || chosen) });
  const q = root && !chosen ? baseQ : placeQ;
  const d = q.data;
  const places = baseQ.data?.places;
  const kinds = placeKinds(places);
  const byStrength = (g: Strength) => (places?.booths ?? []).filter((b) => b.strength === g).map((b) => b.key);
  const open = (c: TrendChild) => router.push({ pathname: '/admin/trend', params: { level: nextLevel(level, c.key), key: c.key, party: d?.party ?? '', back: d?.name ?? '', ...(year ? { year: String(year) } : {}) } });
  const allYears = baseQ.data?.allYears ?? d?.allYears ?? [];
  const top = level === 'assembly';
  const waiting = root && kind !== 'assembly' && !picks.length;
  const options = placeOptions(places, kind, regional).map((o) => ({ ...o, label: o.value === 'none' ? t('trend.noZone') : o.label }));

  return (
    <Screen back={p.back || t('admin.tabs.more')}>
      {/* spec trend-years Y1: 2017 · 2022 · 2017 → 2022 (compare, the default) */}
      {allYears.length > 1 ? (
        <View style={s.pad}>
          <SegmentedControl<string> label={t('trend.yearView')} value={year ? String(year) : 'cmp'} onChange={(v) => setYear(v === 'cmp' ? undefined : Number(v))}
            options={[...allYears.map((y) => ({ value: String(y), label: String(y) })), { value: 'cmp', label: t('trend.compareYears', { from: allYears[0], to: allYears[allYears.length - 1] }) }]} />
        </View>
      ) : null}
      <LargeTitle title={root ? t('trend.title') : d?.name ?? ''} subtitle={m ? t('admin.acTitle', { no: m.acNo, name: m.acName }) : undefined} />
      {root && kinds.length > 1 ? (
        <View style={[s.pad, s.picks]}>
          <Select<PlaceKind> label={t('trend.show')} value={kind} onChange={(v) => { setKind(v); setPicks([]); setGrp(null); setOnly('all'); }}
            options={kinds.map((k) => ({ value: k, label: t(`trend.kind.${k}`) }))} />
          {kind !== 'assembly' ? (
            <MultiSelect label={t(`trend.pick.${kind}`)} placeholder={t(`trend.pick.${kind}`)} options={options} values={picks} onChange={(v) => { setPicks(v); setGrp(null); setOnly('all'); }}
              doneLabel={(n) => t('mv.doneN', { n })} allLabel={t('mv.selectAll')} moreLabel={(n) => t('mv.more', { n })} />
          ) : null}
          {kind === 'booth' ? (
            <View style={s.chipRow}>
              {STRENGTHS.map((g) => {
                const n = byStrength(g).length;
                const on = grp === g;
                return (
                  <Pressable key={g} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !n }} disabled={!n}
                    accessibilityLabel={t('trend.strengthPick', { label: t(`bmap.${SNAME[g]}`), count: n })}
                    onPress={() => { setPicks(byStrength(g)); setGrp(g); setOnly('all'); }} style={[s.chip, s.chipRow, on && s.chipOn, !n && s.off]}>
                    <View style={[s.dot, { backgroundColor: SCOLOR[g] }]} />
                    <AppText variant="callout" weight="semibold" color={on ? colors.textOnAccent : colors.text}>{`${t(`bmap.${SNAME[g]}`)} ${n}`}</AppText>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          {chosen && d ? <AppText variant="headline">{grp ? t('trend.strengthTitle', { label: t(`bmap.${SNAME[grp]}`), count: picks.length }) : picks.length > 1 ? t('trend.combined', { count: picks.length, names: d.name }) : d.name}</AppText> : null}
        </View>
      ) : null}
      {waiting ? null : !d ? (
        <QueryState loading={q.isLoading} error={q.isError} err={q.error} onRetry={() => void q.refetch()} />
      ) : !d.years.length ? (
        <AppText variant="callout" color={colors.textSecondary} align="center" style={s.empty}>{t('trend.none')}</AppText>
      ) : (
        <>
          {d.parties.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
              {d.parties.map((code) => {
                const on = code === d.party;
                return (
                  <Pressable key={code} accessibilityRole="radio" accessibilityState={{ selected: on, checked: on }} aria-checked={on} onPress={() => { setParty(code); setOnly('all'); }} style={[s.chip, s.chipRow, on && s.chipOn]}>
                    {/* spec booth-issues-events-colours A8: each party's own colour */}
                    <View style={[s.dot, { backgroundColor: partyColour(d.colours, code) }, isLight(partyColour(d.colours, code)) && s.dotLine]} />
                    <AppText variant="callout" weight="semibold" color={on ? colors.textOnAccent : colors.text}>{code}</AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
          <Hero d={d} />
          {d.toWin ? <ToWin d={d} /> : null}
          {/* spec flow-fixes O3: vote share as charts; the year rows below stay as the table view. */}
          <Group header={t('trend.shareChart', { year: d.years.at(-1)!.year })}>
            <PartyShare shares={d.years.at(-1)!.shares} votes={d.years.at(-1)!.votes} tableHead={[t('trend.tbl.party'), t('trend.tbl.votes'), t('trend.tbl.share')]} ours={d.party ?? ''} colours={d.colours} a11yLabel={t('trend.shareChart', { year: d.years.at(-1)!.year })} />
          </Group>
          {d.years.length > 1 ? (() => {
            // spec trend-all-parties A1: one line per party (ours first), each in its own colour
            const names = [...new Set(d.years.flatMap((y) => Object.keys(y.shares)))];
            const latest = (k: string) => d.years.at(-1)!.shares[k] ?? 0;
            names.sort((a, b) => (a === d.party ? -1 : b === d.party ? 1 : latest(b) - latest(a)));
            return (
              <Group header={t('trend.overYears')}>
                <PartyTrend ours={d.party ?? ''} a11yLabel={t('trend.overYears')} years={d.years.map((y) => y.year)} head={[t('trend.tbl.party'), t('trend.tbl.change')]}
                  parties={names.map((k) => ({ name: k, color: partyColour(d.colours, k), shares: d.years.map((y) => y.shares[k] ?? 0), votes: d.years.map((y) => y.votes[k]) }))} />
              </Group>
            );
          })() : null}
          <Group header={t('trend.byYear')} footer={d.sample ? t('trend.sample') : t('trend.source')}>
            {[...d.years].reverse().map((y, i, arr) => <YearBar key={y.year} y={y} party={d.party ?? ''} colours={d.colours} last={i === arr.length - 1} />)}
          </Group>
          {d.closeLosses.length ? (
            <Group>
              <Row title={t('trend.closeLosses', { count: d.closeLosses.length })} subtitle={t('trend.closeSub')} leading={<IconSquare name="map" bg={colors.warning} />}
                chevron onPress={() => router.push({ pathname: '/admin/map', params: { mode: 'result' } })} last={level !== 'assembly'} />
              {level === 'assembly' ? <Row title={t('win.title')} subtitle={t('win.rowSub')} leading={<IconSquare name="trophy" bg={colors.success} />} chevron onPress={() => router.push({ pathname: '/admin/win-plan', params: { party: d.party ?? '' } })} last /> : null}
            </Group>
          ) : null}
          {bottomRows(d, top).length ? (() => {
            // spec trend-multi S2: booth rows can be filtered by Strong / Moderate / Weak (same as the Map).
            // spec trend-multi P2: every row (booth, zone, block, area) carries its strength for the selected party.
            // spec trend-booths R1/R3: the whole assembly lists booths (not zones); strength is for the party picked.
            const list = bottomRows(d, top);
            const counts = strengthCounts(list);
            const booths = list.some((c) => c.strength);
            const rows = booths && only !== 'all' ? list.filter((c) => c.strength === only) : list;
            return (
            <>
            {booths && (top || list.length > 1) ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
                {(['all', ...STRENGTHS] as const).map((g) => {
                  const on = only === g;
                  const n = counts[g];
                  return (
                    <Pressable key={g} accessibilityRole="radio" accessibilityState={{ selected: on, checked: on }} onPress={() => setOnly(g)} style={[s.chip, s.chipRow, on && s.chipOn]}>
                      {g === 'all' ? null : <View style={[s.dot, { backgroundColor: SCOLOR[g] }]} />}
                      <AppText variant="callout" weight="semibold" color={on ? colors.textOnAccent : colors.text}>{`${g === 'all' ? t('trend.all') : t(`bmap.${SNAME[g]}`)} ${n}`}</AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
            {rows.length ? (
            <Group header={t(top && list.some((c) => !/^\d+$/.test(c.key)) ? 'trend.children.assembly' : 'trend.children.booths')}>
              {rows.map((c, i) => (
                <TrendCard key={c.key} c={c} last={i === rows.length - 1} onPress={() => open(c)} />
              ))}
            </Group>
          ) : null}
            </>
            );
          })() : null}
          {level === 'booth' && key ? (
            <View style={[s.pad, s.actions]}>
              <Button kind="tinted" label={t('trend.boothDetails')} onPress={() => router.push({ pathname: '/admin/booth', params: { no: key } })} style={s.flex} />
              <Button label={t('trend.startTask')} onPress={() => router.push('/admin/tasks')} style={s.flex} />
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Hero({ d }: { d: Trend }) {
  const { t } = useTranslation();
  const last = d.years.at(-1)!;
  const prev = d.years.at(-2);
  const up = (d.swing ?? 0) >= 0;
  return (
    <View style={s.hero} accessible accessibilityLabel={t('trend.heroA11y', { party: d.party, year: last.year, ours: last.ours, swing: d.swing ?? 0 })}>
      <View style={s.flex}>
        <AppText variant="caption" color={colors.textOnAccent}>{t('trend.ourShare', { party: d.party, year: last.year })}</AppText>
        <AppText variant="largeTitle" color={colors.textOnAccent} tabular>{`${last.ours}%`}</AppText>
        {/* spec dec06-fixes I10: the votes behind the share */}
        {d.party && last.votes[d.party] != null ? <AppText variant="callout" weight="semibold" color={colors.textOnAccent} tabular>{t('trend.votesN', { n: fmt(last.votes[d.party]) })}</AppText> : null}
        <AppText variant="footnote" color={colors.textOnAccent}>{t(last.margin > 0 ? 'trend.wonBy' : 'trend.lostBy', { n: fmt(Math.abs(last.margin)) })}</AppText>
        {/* spec trend-multi P4 */}
        {d.strength ? <AppText variant="footnote" weight="bold" color={colors.textOnAccent}>{t('trend.strengthFor', { label: t(`bmap.${SNAME[d.strength]}`), party: d.party })}</AppText> : null}
      </View>
      {d.swing !== null && prev ? (
        <View style={s.swing}>
          <AppText variant="title2" color={colors.textOnAccent} tabular>{`${up ? '▲' : '▼'} ${Math.abs(d.swing)}%`}</AppText>
          <AppText variant="caption" color={colors.textOnAccent}>{t('trend.since', { year: prev.year })}</AppText>
          {d.party && last.votes[d.party] != null && prev.votes[d.party] != null ? <AppText variant="caption" color={colors.textOnAccent} tabular>{t('trend.votesN', { n: `${last.votes[d.party] - prev.votes[d.party] >= 0 ? '+' : '−'}${fmt(Math.abs(last.votes[d.party] - prev.votes[d.party]))}` })}</AppText> : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * spec dec06-fixes R3: one booth / place in the Trend list. The name has its own line(s) (long names wrap instead of
 * squeezing the numbers); share, votes and the change since last time sit on the line below.
 */
function TrendCard({ c, last, onPress }: { c: TrendChild; last: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const dot = c.strength ? SCOLOR[c.strength] : groupColor(c.group);
  const isBooth = /^\d+$/.test(c.key);
  // spec dec06-fixes R5: the number shows once (in the box), so "112 · " is taken off the name
  const title = isBooth ? c.name.replace(/^\s*\d+\s*·\s*/, '') : c.name;
  // number + full name, % on the right; under the %: (party votes / all votes) and ▲ / ▼ change; status last.
  return (
    <PlaceCard no={isBooth ? c.key : undefined} badgeColor={dot} title={title} pct={c.ours === null ? undefined : `${c.ours}%`} onPress={onPress} last={last}
      a11yLabel={t('trend.childA11y', { name: c.name, ours: c.ours ?? 0, swing: c.swing ?? 0, margin: c.margin ?? 0 })}
      pctSub={c.ours === null ? undefined : (
        <>
          {c.oursVotes != null ? <AppText variant="footnote" tabular color={colors.textSecondary}>{`(${fmt(c.oursVotes)}${c.totalVotes != null ? ` / ${fmt(c.totalVotes)}` : ''})`}</AppText> : null}
          {c.swing !== null ? <AppText variant="footnote" weight="semibold" tabular color={c.swing >= 0 ? group.our.text : group.opp.text}>{`${c.swing >= 0 ? '▲' : '▼'} ${Math.abs(c.swing)}`}</AppText> : null}
        </>
      )}
      line2={!isBooth && c.ours !== null ? <View style={[s.dot, { backgroundColor: dot }]} /> : undefined}
      line3={c.margin === null ? undefined : `${c.strength ? t(`bmap.${SNAME[c.strength]}`) : t(`win.${c.group ?? 'swing'}`)} · ${t(c.margin > 0 ? 'trend.wonBy' : 'trend.lostBy', { n: fmt(Math.abs(c.margin)) })}`} />
  );
}

function YearBar({ y, party, last, colours }: { y: TrendYear; party: string; last: boolean; colours?: Record<string, string> }) {
  const { t } = useTranslation();
  const rival = Object.entries(y.shares).filter(([k]) => k !== party).sort((a, b) => b[1] - a[1])[0];
  const others = Math.max(0, 100 - y.ours - (rival?.[1] ?? 0));
  return (
    <View style={[s.year, !last && s.sep]} accessible accessibilityLabel={t('trend.yearA11y', { year: y.year, party, ours: y.ours, rival: rival?.[0] ?? '', rivalPct: rival?.[1] ?? 0 })}>
      <View style={s.yearTop}>
        <AppText variant="headline" tabular>{String(y.year)}</AppText>
        <AppText variant="footnote" color={colors.textSecondary}>{`${party} ${y.ours}%${y.votes[party] != null ? ` (${fmt(y.votes[party])})` : ''} · ${rival?.[0] ?? ''} ${rival?.[1] ?? 0}%${rival && y.votes[rival[0]] != null ? ` (${fmt(y.votes[rival[0]])})` : ''}${y.estimated ? ` · ${t('trend.estimated', { count: y.estimated })}` : ''}`}</AppText>
      </View>
      <View style={s.bar}>
        <View style={{ width: `${y.ours}%`, backgroundColor: colours ? partyColour(colours, party) : chart.our }} />
        <View style={{ width: `${rival?.[1] ?? 0}%`, backgroundColor: colours && rival ? partyColour(colours, rival[0]) : colors.textSecondary }} />
        <View style={{ width: `${others}%`, backgroundColor: chart.none }} />
      </View>
    </View>
  );
}

function ToWin({ d }: { d: Trend }) {
  const { t } = useTranslation();
  const w = d.toWin!;
  return (
    <Group header={t('trend.toWin')} footer={t('trend.toWinNote')}>
      <View style={s.card}>
        <View style={s.yearTop}>
          <AppText variant="callout" color={colors.textSecondary}>{t('trend.needAbout')}</AppText>
          <AppText variant="title2" tabular>{t('trend.oursN', { n: fmt(w.needed) })}</AppText>
        </View>
        <ProgressBar value={w.needed ? w.oursFound / w.needed : 0} color={chart.our} label={t('trend.toWinA11y', { found: w.oursFound, needed: w.needed })} />
        <View style={s.yearTop}>
          <AppText variant="footnote" weight="semibold" color={colors.successText}>{t('trend.found', { n: fmt(w.oursFound) })}</AppText>
          <AppText variant="footnote" weight="semibold" color={colors.warning}>{t('trend.toGo', { n: fmt(w.toGo) })}</AppText>
        </View>
      </View>
    </Group>
  );
}

const s = themed(() => StyleSheet.create({
  empty: { padding: spacing.xxxl },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  chip: { minHeight: 36, paddingHorizontal: spacing.md, borderRadius: radius.full, backgroundColor: colors.surface, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.accent },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  off: { opacity: 0.4 },
  dotLine: { borderWidth: 1, borderColor: colors.separator },
  pad: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  picks: { gap: spacing.sm },
  hero: { flexDirection: 'row', alignItems: 'flex-end', marginHorizontal: spacing.lg, marginTop: spacing.md, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.success },
  swing: { alignItems: 'flex-end' },
  flex: { flex: 1 },
  year: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm },
  sep: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
  // spec dec06-fixes R3: Trend booth / place card
  yearTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.sm },
  bar: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', backgroundColor: chart.track, gap: 2 },
  card: { padding: spacing.lg, gap: spacing.sm },
  dot: { width: 14, height: 14, borderRadius: 7 },
  actions: { flexDirection: 'row', gap: spacing.md, paddingBottom: spacing.xl },
}));
