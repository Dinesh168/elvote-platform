import { useBoothText, useRegionalData } from '@/features/data';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { adminApi, type SurnameCounts, type SurnamePlace } from '@/api/adminApi';
import { AppText, Group, Icon, LargeTitle, Row, Screen, SegmentedControl, Select, Sheet } from '@/design/components';
import { MultiSelect } from '@/design/components/MultiSelect';
import { placeKinds, placeOptions, type PlaceKind } from '@/features/trend/places';
import { themed } from '@/design/theme';
import { chart, colors, fonts, hairline, radius, spacing } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { useActiveMembership } from '@/stores/session';
import { searchAll } from '@/lib/search';

const fmt = (n: number) => n.toLocaleString('en-IN');
const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

/**
 * Admin → Dashboard → Surnames (spec usability-r2 A2, surnames-places): every surname with its voter count, % met and
 * % our; search, sort by most voters or A–Z. Show = Whole assembly or several zones / blocks / areas / booths (ticked);
 * "No surname" (one word or junk) is the last row; tapping a row shows that surname booth by booth. Counts only.
 */
type Item = SurnameCounts & { key: string; label: string; surname: string | null };

export default function AdminSurnames() {
  const { t } = useTranslation();
  const m = useActiveMembership();
  const mid = m?.id ?? '';
  const regional = useRegionalData();
  const [kind, setKind] = useState<PlaceKind>('assembly');
  const [picks, setPicks] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'count' | 'az'>('count');
  const [open, setOpen] = useState<Item | null>(null);
  const place: SurnamePlace = kind !== 'assembly' && picks.length ? { kind, keys: [...picks].sort() } : {};
  // The whole-assembly answer carries the place lists for the picker; it stays loaded while places are ticked.
  const baseQ = useQuery({ queryKey: ['surnames', mid, '', ''], queryFn: () => adminApi.surnames(mid), enabled: !!mid });
  const pickQ = useQuery({ queryKey: ['surnames', mid, place.kind ?? '', place.keys?.join('|') ?? ''], queryFn: () => adminApi.surnames(mid, place), enabled: !!mid && !!place.kind });
  const dataQ = place.kind ? pickQ : baseQ;
  const places = baseQ.data?.places;
  const kinds = placeKinds(places);
  const options = placeOptions(places, kind, regional).map((o) => ({ ...o, label: o.value === 'none' ? t('trend.noZone') : o.label }));
  const noneLabel = t('asur.noSurname');
  const rows = useMemo(() => {
    const d = dataQ.data;
    const named: Item[] = (d?.surnames ?? []).map((r) => ({ ...r, key: r.surname, label: r.surname }));
    const list = searchAll(named, q, (r) => [r.label]); // spec phones-meetings-search A8
    const sorted = sort === 'az' ? [...list].sort((a, b) => a.label.localeCompare(b.label)) : list;
    const none: Item[] = d?.noSurname?.total && searchAll([noneLabel], q, (x) => [x]).length
      ? [{ ...d.noSurname, key: '_none', label: noneLabel, surname: null }] : [];
    return [...sorted, ...none]; // spec surnames-places A2: No surname always last
  }, [dataQ.data, q, sort, noneLabel]);

  return (
    <Screen width="medium" back={t('admin.tabs.dashboard')} scroll={false}>
      <LargeTitle title={t('asur.title')} subtitle={dataQ.data ? t('asur.sub', { n: fmt(dataQ.data.surnames.length), voters: fmt(dataQ.data.voters) }) : undefined} />
      <View style={s.controls}>
        <View style={s.search}>
          <Icon name="search" size={18} color={colors.textSecondary} />
          <TextInput value={q} onChangeText={setQ} placeholder={t('asur.search')} placeholderTextColor={colors.textTertiary} style={s.input} accessibilityLabel={t('asur.search')} autoCorrect={false} />
        </View>
        {kinds.length > 1 ? (
          <View style={s.pickers}>
            <View style={s.flex}>
              <Select<PlaceKind> label={t('asur.show')} value={kind} onChange={(v) => { setKind(v); setPicks([]); }}
                options={kinds.map((k) => ({ value: k, label: t(`trend.kind.${k}`) }))} />
            </View>
            {kind !== 'assembly' ? (
              <View style={s.flex}>
                <MultiSelect label={t(`trend.pick.${kind}`)} placeholder={t(`trend.pick.${kind}`)} options={options} values={picks} onChange={setPicks}
                  doneLabel={(n) => t('mv.doneN', { n })} allLabel={t('mv.selectAll')} moreLabel={(n) => t('mv.more', { n })} />
              </View>
            ) : null}
          </View>
        ) : null}
        <SegmentedControl options={[{ value: 'count', label: t('asur.most') }, { value: 'az', label: t('asur.az') }]} value={sort} onChange={setSort} />
        {rows.length ? <AppText variant="footnote" color={colors.textSecondary}>{t('asur.tapHint')}</AppText> : null}
      </View>
      {!dataQ.data ? (
        <QueryState loading={dataQ.isLoading} error={dataQ.isError} err={dataQ.error} onRetry={() => void dataQ.refetch()} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.key}
          initialNumToRender={25}
          keyboardDismissMode="on-drag"
          contentContainerStyle={s.list}
          ListEmptyComponent={<AppText variant="callout" color={colors.textSecondary} align="center" style={s.empty}>{t('asur.none')}</AppText>}
          renderItem={({ item, index }) => {
            const met = pct(item.met, item.total);
            const our = pct(item.our, item.total);
            return (
              <Pressable onPress={() => setOpen(item)} accessibilityRole="button"
                style={({ pressed }) => [s.row, index === 0 && s.first, index === rows.length - 1 && s.last, pressed && s.pressed]}
                accessibilityLabel={t('asur.a11y', { name: item.label, n: fmt(item.total), met, our })}>
                <View style={s.rowTop}>
                  <AppText variant="headline" style={s.flex} numberOfLines={1} color={item.surname === null ? colors.textSecondary : undefined}>{item.label}</AppText>
                  <AppText variant="headline" tabular>{fmt(item.total)}</AppText>
                  <Icon name="chevron-forward" size={18} color={colors.textTertiary} />
                </View>
                <View style={s.track}>
                  <View style={[s.fill, { width: `${our}%`, backgroundColor: chart.our }]} />
                  <View style={[s.fill, { width: `${Math.max(0, met - our)}%`, backgroundColor: colors.successTint }]} />
                </View>
                <AppText variant="footnote" color={colors.textSecondary}>{t('asur.line', { met, our, target: fmt(item.target), opp: fmt(item.opp) })}</AppText>
              </Pressable>
            );
          }}
        />
      )}
      {open ? <SurnameBoothsSheet mid={mid} item={open} place={place} onClose={() => setOpen(null)} /> : null}
    </Screen>
  );
}

/** spec surnames-places A3: one surname booth by booth inside the chosen place (counts only). */
function SurnameBoothsSheet({ mid, item, place, onClose }: { mid: string; item: Item; place: SurnamePlace; onClose: () => void }) {
  const { t } = useTranslation();
  const { boothLabel } = useBoothText();
  const q = useQuery({
    queryKey: ['surnameBooths', mid, item.surname ?? '', place.kind ?? '', place.keys?.join('|') ?? ''],
    queryFn: () => adminApi.surnameBooths(mid, item.surname, place),
    enabled: !!mid,
  });
  const d = q.data;
  return (
    <Sheet visible title={item.label} onClose={onClose}>
      {!d ? <QueryState loading={q.isLoading} error={q.isError} err={q.error} onRetry={() => void q.refetch()} /> : (
        <View style={s.sheet}>
          <AppText variant="headline">{t('asur.totalN', { n: fmt(d.total) })}</AppText>
          <Group header={t('asur.inBooths')}>
            {d.booths.map((b, i) => (
              <Row key={b.no} title={boothLabel(b.no, b.name)} value={fmt(b.total)}
                subtitle={t('asur.boothRow', { n: fmt(b.total), met: pct(b.met, b.total), our: pct(b.our, b.total) })} last={i === d.booths.length - 1} />
            ))}
          </Group>
        </View>
      )}
    </Sheet>
  );
}

const s = themed(() => StyleSheet.create({
  controls: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingBottom: spacing.sm },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 40, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.fill },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 17, color: colors.text, height: 40 },
  pickers: { flexDirection: 'row', gap: spacing.sm },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxxl },
  row: { backgroundColor: colors.surface, paddingHorizontal: spacing.lg, paddingVertical: 10, gap: 6, borderBottomWidth: hairline, borderBottomColor: colors.separator },
  first: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  last: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg, borderBottomWidth: 0 },
  rowTop: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  track: { flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.ringTrack },
  fill: { height: 6 },
  empty: { padding: spacing.xxl },
  pressed: { opacity: 0.7 },
  sheet: { padding: spacing.lg, gap: spacing.md },
}));
