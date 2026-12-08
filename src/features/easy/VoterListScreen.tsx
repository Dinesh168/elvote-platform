/**
 * spec easy-redesign V3: Voters | Houses list with search, Filter, Sort, removable chips and a result line. Used as
 * the Voters tab (root) and, with a Back + path bar, when Home opens a shortcut (pushed: Back returns to Home as it was).
 */
import { FlashList } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { GroupCode, Task, Voter } from '@/api/types';
import {
  ActivePills, AppText, ChipRow, ChoiceRow, FilterSheet, Icon, PathBar, Screen, SearchBox, SectionBand, Sheet, Toast, ToolRow,
  SegmentedControl, type ChipItem, type FilterCat } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, easy, radius, spacing } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { keys, queryClient, saveVoter, useTasks, useVoters, type SaveHandle } from '@/features/data';
import { TeamBar } from '@/features/shell/TeamBar';
import { goBack } from '@/features/shell/navHistory';
import { SyncBadge } from '@/features/sync/SyncBadge';
import { VoterRow } from '@/features/voters/VoterRow';
import { usePrefs } from '@/stores/prefs';
import {
  activeKeys, houseLabel, houseList, housePhone, houseSections, houseSizeOf, voterHouseKeys, isCloseOnly, isLeaving, matchVoter, sortHouses, toggleFilter, visibleVoters, withoutKey,
  type Keep,
  type HouseColour, type HouseSort, type VoterFilters, type VoterSort, VOTER_SORTS,
} from './logic';
import { useActiveMembership } from '@/stores/session';
import { filterTitle, filterWord, filtersFromParams, houseWord, sectionKey, sectionLabel, sortWord } from './labels';
import { inWhere, useWhereFor, WhereBar } from './WhereBar';
import { houseBand, HOUSE_BANDS } from './houseKeys';
import { searchAll } from '@/lib/search';
import { isVisited, tracksVisits, useLocalVisits, withVisits } from '@/features/tasks/visits';
import { showTabs, taskBase, taskIdFor, taskList, willLeave, type VisitTab } from '@/features/tasks/taskView';

type Item =
  | { kind: 'band'; key: string; label: string; count: number }
  | { kind: 'voter'; key: string; voter: Voter };

export function VoterListScreen({ pushed, housePath, admin }: { pushed?: boolean; housePath: string; admin?: boolean }) {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ f?: string; chip?: string; preset?: string; mode?: string; hc?: string; hs?: string; hm?: string; open?: string; task?: string; q?: string; from?: string; booth?: string; sec?: string }>();
  const myBooth = usePrefs((s) => s.booth);
  // Admin pages name the booth (and section) in the route; volunteers use their picked booth.
  const booth = admin && Number(params.booth) > 0 ? Number(params.booth) : myBooth;
  const votersQ = useVoters(booth);
  const tasks = useTasks().data;
  const whereV = useWhereFor(booth);
  const where = admin ? { sec: params.sec ?? null, house: null } : whereV;

  const housesOn = useActiveMembership()?.features?.houses !== false; // spec feature-switches F1
  const [mode, setMode] = useState<'voters' | 'houses'>(params.mode === 'houses' && housesOn ? 'houses' : 'voters');
  const [f, setF] = useState<VoterFilters>(() => filtersFromParams(params));
  const isAdmin = useActiveMembership()?.role === 'admin';
  const [hc, setHc] = useState<HouseColour | 'all'>((params.hc as HouseColour) || 'all');
  // spec house-phone H2: houses with / without a phone number (house list only)
  const hmOf = (x?: string) => (x === 'with' || x === 'without' ? x : undefined);
  const [hm, setHm] = useState<'with' | 'without' | undefined>(hmOf(params.hm));
  const [sort, setSort] = useState<VoterSort>('sno');
  const [hsort, setHsort] = useState<HouseSort>('sno');
  const [q, setQ] = useState(params.q ?? '');
  const [openId, setOpenId] = useState<string | null>(params.open ?? null);
  // spec task-marking TM6/TM7: only the pushed task page (opened from Tasks) is inside a task; the Voters tab never is.
  const [taskId] = useState<string | null>(() => taskIdFor(pushed, params.task));
  const [sheet, setSheet] = useState<'filter' | 'sort' | null>(null);
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  // spec task-visits V2: the task with this phone's visits joined in; To visit / Done inside a task tracked by visits
  const localVisits = useLocalVisits((st) => st.byTask);
  const task: Task | null = useMemo(() => { const x = tasks?.find((y) => y.id === taskId); return x ? withVisits(x, localVisits) : null; }, [tasks, taskId, localVisits]);
  const [visitTab, setTab] = useState<VisitTab>('todo');

  // A new link (shortcut) on the root Voters tab sets fresh filters.
  const paramKey = JSON.stringify(params);
  useEffect(() => {
    if (pushed) return;
    /* eslint-disable react-hooks/set-state-in-effect -- a navigation (new params) resets the filters on purpose */
    setF(filtersFromParams(params));
    setMode(params.mode === 'houses' && housesOn ? 'houses' : 'voters');
    setHc((params.hc as HouseColour) || 'all');
    setHm(hmOf(params.hm));
    setQ(params.q ?? '');
    if (params.open) setOpenId(params.open);
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramKey]);

  // spec house-size O1b/V1: house keys (number or NA-xx) and size bands come from the whole booth.
  const boothVoters = useMemo(() => (votersQ.data ?? []).filter((v) => v.booth === booth), [votersQ.data, booth]);
  const hkeys = useMemo(() => voterHouseKeys(boothVoters), [boothVoters]);
  const sizeOf = useMemo(() => houseSizeOf(boothVoters), [boothVoters]);
  // spec voter-surname-epic V2: the voter just marked stays until the card closes or the filter / search changes.
  const [keep, setKeep] = useState<Keep | null>(null);
  const keepId = keep?.id ?? null;
  const groupPicked = !!f.grp;
  // spec task-marking TM1/TM2: the task's voters (the To visit / Done tab only with the All chip); the voter just
  // marked stays until its card closes. The counts at the top use the whole task (countBase).
  const here = useMemo(() => boothVoters.filter((v) => inWhere(v, where, hkeys)), [boothVoters, where, hkeys]);
  const scoped = useMemo(() => taskList(here, task, visitTab, groupPicked, keepId), [here, task, visitTab, groupPicked, keepId]);
  const countBase = useMemo(() => taskBase(here, task, keepId), [here, task, keepId]);
  const setVisitTab = (x: VisitTab) => { setKeep(null); setTab(x); };
  const noGrp = useMemo(() => withoutKey(f, 'grp'), [f]);
  // spec admin-fixes-r1 V1: how many voters share each house number in this booth ("Same address voters (n)").
  const perHouse = useMemo(() => {
    const n = new Map<string, number>();
    for (const v of boothVoters) { const k = hkeys.get(v.id); if (k) n.set(k, (n.get(k) ?? 0) + 1); }
    return n;
  }, [boothVoters, hkeys]);
  const voters = useMemo(() => visibleVoters(scoped, f, q, sort, keep, sizeOf), [scoped, f, q, sort, keep, sizeOf]);
  const houses = useMemo(() => {
    const all = houseList(scoped, hkeys).filter((h) => (hc === 'all' || h.colour === hc) && (!f.hs || houseBand(h.size) === f.hs) && (!hm || (hm === 'with') === housePhone(h)));
    // spec phones-meetings-search A8: house number from the start, head's name by word start / close spelling
    return sortHouses(searchAll(all, q, (h) => [h.head.name], (h) => [h.house]), hsort);
  }, [scoped, hkeys, hc, f.hs, hm, q, hsort]);

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    if (mode === 'houses') {
      // spec house-list H1: house-number heading, then the house's voters as normal rows (no merged house card).
      for (const x of houseSections(houses)) out.push(x.kind === 'band' ? { kind: 'band', key: x.key, label: houseLabel(t, x.house), count: x.count } : x);
      return out;
    }
    // spec phones-meetings-search A8: close spellings come last, after a "Did you mean" line
    const near = voters.filter((v) => isCloseOnly(v, q) && v.id !== keep?.id);
    const hit = near.length ? voters.filter((v) => !near.includes(v)) : voters;
    if (sort === 'sno' || sort === 'house') {
      let cur: string | null = null;
      const counts = new Map<string, number>();
      for (const v of hit) counts.set(sectionKey(v), (counts.get(sectionKey(v)) ?? 0) + 1);
      for (const v of hit) {
        if (sectionKey(v) !== cur) { cur = sectionKey(v); out.push({ kind: 'band', key: `b-${cur}`, label: sectionLabel(t, v), count: counts.get(cur) ?? 0 }); }
        out.push({ kind: 'voter', key: v.id, voter: v });
      }
    } else for (const v of hit) out.push({ kind: 'voter', key: v.id, voter: v });
    if (near.length) {
      out.push({ kind: 'band', key: 'b-mean', label: t('common.didYouMean'), count: near.length });
      for (const v of near) out.push({ kind: 'voter', key: v.id, voter: v });
    }
    return out;
  }, [mode, houses, voters, sort, t, q, keep]);

  const onGroup = useCallback((v: Voter, g: GroupCode | null) => {
    // spec task-visits V1: a group set inside a task also counts as a visit for that task (that task only);
    // spec task-marking TM3: clearing a mark (g = null) adds no visit (an earlier one stays)
    const inTask = tracksVisits(task) && g ? task!.id : undefined;
    const handle: SaveHandle = saveVoter(v, { group: g, ...(inTask ? { task: inTask } : {}) });
    if (inTask) useLocalVisits.getState().add(inTask, String(v.id));
    setKeep({ id: v.id, f, q });
    if (taskId) queryClient.setQueryData<Task[]>(keys.tasks, (old) => old?.map((x) => (x.id === taskId ? { ...x, lastWorkedAt: new Date().toISOString() } : x)));
    const msg = g ? t('voters.saved', { name: v.name, group: t(`groups.${g}`) }) : t('voters.cleared', { name: v.name });
    setToast({ msg, undo: () => { handle.undo(); setToast(null); } });
  }, [t, taskId, f, q, task]);
  // spec task-visits V2: Met ✓ = a visit for this task only (no other change needed)
  const onMet = useCallback((v: Voter) => {
    if (!task) return;
    saveVoter(v, { task: task.id });
    useLocalVisits.getState().add(task.id, String(v.id));
    setKeep({ id: v.id, f, q });
    // spec task-marking TM5: a visit cannot be taken back, so no Undo here
    setToast({ msg: t('tv.saved', { name: v.name, task: task.name }) });
  }, [task, t, f, q]);
  const onPatch = useCallback((v: Voter, patch: Partial<Voter>) => { saveVoter(v, patch); setKeep({ id: v.id, f, q }); }, [f, q]);
  // Closing the card or opening another voter lets the kept voter leave the list.
  const onToggle = useCallback((id: string) => { setOpenId((cur) => (cur === id ? null : id)); setKeep(null); }, []);

  // ---------- chips / filters ----------
  const cnt = (x: VoterFilters) => countBase.filter((v) => matchVoter(v, x, sizeOf)).length;
  const grpChips: ChipItem[] = [
    { key: 'all', label: t('easy.all'), icon: 'people', count: cnt(noGrp), selected: !f.grp, onPress: () => setF(noGrp) },
    ...(['our', 'target', 'opp'] as GroupCode[]).map((g) => ({ key: g, label: t(`groups.${g}`), icon: g === 'our' ? 'thumbs-up' : g === 'target' ? 'swap-horizontal' : 'thumbs-down', count: cnt({ ...noGrp, grp: g }), selected: f.grp === g, tone: g, onPress: () => setF({ ...noGrp, grp: g }) })),
    { key: 'none', label: t('groups.none'), icon: 'help-circle', count: cnt({ ...noGrp, grp: 'none' }), selected: f.grp === 'none', tone: 'grey' as const, onPress: () => setF({ ...noGrp, grp: 'none' }) },
  ];
  const hs = houseList(scoped, hkeys).filter((h) => !f.hs || houseBand(h.size) === f.hs);
  const allHs = houseList(scoped, hkeys);
  const houseChips: ChipItem[] = (['all', 'left', 'our', 'target', 'opp'] as const).map((c) => ({
    key: c, label: houseWord(t, c), icon: c === 'left' ? 'enter-outline' : 'home', count: c === 'all' ? hs.length : hs.filter((h) => h.colour === c).length,
    selected: hc === c, tone: c === 'all' ? undefined : c === 'left' ? ('grey' as const) : c, onPress: () => setHc(c),
  }));
  const pills = mode === 'voters'
    ? activeKeys(f).filter((k) => k !== 'grp').map((k) => ({ label: filterWord(t, k, String(f[k])), onRemove: () => setF(withoutKey(f, k)) }))
    : [...(f.hs ? [{ label: filterWord(t, 'hs', f.hs), onRemove: () => setF(withoutKey(f, 'hs')) }] : []),
       ...(hm ? [{ label: filterWord(t, 'mobile', hm), onRemove: () => setHm(undefined) }] : [])];
  const opt = (k: keyof VoterFilters, vals: string[]) => vals.map((val) => ({
    key: val, label: filterWord(t, k, val), count: cnt({ ...f, [k]: val } as VoterFilters), selected: f[k] === val, onPress: () => setF(toggleFilter(f, k, val)),
  }));
  // spec house-size V1: House size filter (voters: voters of such houses; houses: houses of that size)
  const sizeCat: FilterCat = { title: t('hsize.cat'), icon: 'business', opts: HOUSE_BANDS.map((b) => ({
    key: b, label: filterWord(t, 'hs', b), count: mode === 'voters' ? cnt({ ...f, hs: b }) : allHs.filter((h) => houseBand(h.size) === b && (hc === 'all' || h.colour === hc)).length,
    selected: f.hs === b, onPress: () => setF(toggleFilter(f, 'hs', b)),
  })) };
  const cats: FilterCat[] = mode === 'voters' ? [
    { title: t('easy.cat.group'), icon: 'thumbs-up', opts: opt('grp', ['our', 'target', 'opp', 'none']) },
    { title: t('easy.cat.phone'), icon: 'call', opts: opt('mobile', ['with', 'without']) },
    { title: t('easy.cat.age'), icon: 'person', opts: opt('age', ['a1', 'a2', 'a3', 'a4']) },
    { title: t('easy.cat.sex'), icon: 'people', opts: opt('sex', ['M', 'F', 'T']) },
    { title: t('easy.cat.living'), icon: 'walk', opts: opt('res', ['here', 'moved', 'died', 'not_found']) },
    { title: t('easy.cat.poll'), icon: 'checkbox', opts: [...opt('help', ['yes']), ...opt('voted', ['yes', 'no'])] },
    sizeCat,
  ] : [
    sizeCat,
    // spec house-phone H2 (owner 2026-12-06: for volunteers too)
    ...([{ title: t('easy.cat.phone'), icon: 'call', opts: (['with', 'without'] as const).map((x) => ({ key: x, label: filterWord(t, 'mobile', x), count: hs.filter((h) => (x === 'with') === housePhone(h)).length, selected: hm === x, onPress: () => setHm(hm === x ? undefined : x) })) }]),
    { title: t('easy.cat.houseColour'), icon: 'home', opts: (['our', 'target', 'opp', 'left'] as HouseColour[]).map((c) => ({ key: c, label: houseWord(t, c), count: hs.filter((h) => h.colour === c).length, selected: hc === c, onPress: () => setHc(hc === c ? 'all' : c) })) },
  ];
  const fCount = mode === 'voters' ? activeKeys(f).length : (hc === 'all' ? 0 : 1) + (f.hs ? 1 : 0) + (hm ? 1 : 0);
  const title = task ? task.name : mode === 'houses' ? houseWord(t, hc) : filterTitle(t, f);
  const resultLine = mode === 'houses' ? t('easy.nHouses', { n: houses.length }) : t('easy.nVoters', { n: voters.length });

  const header = (
    <View style={s.headerBox}>
      <ChipRow chips={mode === 'voters' ? grpChips : houseChips} />
      <ActivePills pills={pills} onClear={() => { setF({}); setHc('all'); setQ(''); }} />
      <AppText variant="callout" weight="bold" color={colors.textSecondary}>{resultLine}</AppText>
    </View>
  );

  return (
    <Screen width="medium" scroll={false} header={pushed ? undefined : <TeamBar trailing={<SyncBadge />} say={t('easy.say.list')} />} trailing={pushed ? undefined : <SyncBadge />}>
      {pushed ? (
        <PathBar back={params.from || t('tabs.home')} onBack={goBack} crumbs={[{ label: params.from || t('tabs.home'), onPress: goBack }, { label: title }]} />
      ) : null}
      <View style={s.top}>
        {!pushed ? <WhereBar voters={(votersQ.data ?? []).filter((v) => v.booth === booth)} /> : null}
        <View style={s.modes}>
          {(housesOn ? (['voters', 'houses'] as const) : (['voters'] as const)).map((md) => {
            const on = mode === md;
            return (
              <Pressable key={md} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setMode(md)} style={({ pressed }) => [s.mode, on && s.modeOn, pressed && { opacity: 0.8 }]}>
                <Icon name={md === 'voters' ? 'people' : 'home'} size={22} color={on ? colors.textOnAccent : easy.active} />
                <AppText variant="body" weight="bold" color={on ? colors.textOnAccent : easy.active}>{md === 'voters' ? t('easy.voters') : t('easy.housesTitle')}</AppText>
                {on ? <Icon name="checkmark" size={18} color={colors.textOnAccent} /> : null}
              </Pressable>
            );
          })}
        </View>
        {showTabs(task, groupPicked) ? (
          <SegmentedControl<'todo' | 'done'> label={task!.name} value={visitTab} onChange={setVisitTab}
            options={[{ value: 'todo', label: t('tv.toVisit') }, { value: 'done', label: t('tv.done', { n: (task!.visited ?? []).length }) }]} />
        ) : null}
        <SearchBox value={q} onChange={setQ} placeholder={mode === 'houses' ? t('easy.searchHouse') : t('easy.searchVoter')} />
        <ToolRow filterCount={fCount} onFilter={() => setSheet('filter')} sortWord={mode === 'houses' ? t(`easy.hsort.${hsort}`) : sortWord(t, sort)} onSort={() => setSheet('sort')} />
      </View>

      {!votersQ.data ? (
        <QueryState loading={votersQ.isLoading} error={votersQ.isError} err={votersQ.error} onRetry={() => void votersQ.refetch()} />
      ) : (
        <FlashList
          key={Platform.OS === 'web' ? `${mode}:${q.trim()}:${JSON.stringify(f)}:${hc}` : mode}
          data={items}
          extraData={openId}
          keyExtractor={(it) => it.key}
          getItemType={(it) => (it.kind === 'voter' && it.voter.id === openId ? 'open' : it.kind)}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={header}
          ListEmptyComponent={
            <View style={s.empty}>
              <Icon name="search" size={40} color={colors.textSecondary} />
              <AppText variant="title2" align="center">{t('voters.empty')}</AppText>
              <Pressable accessibilityRole="button" onPress={() => { setF({}); setHc('all'); setQ(''); }} style={s.showAll}><AppText variant="body" weight="bold" color={colors.textOnAccent}>{t('easy.showAll')}</AppText></Pressable>
            </View>
          }
          contentContainerStyle={{ paddingBottom: 96 }}
          renderItem={({ item }) =>
            item.kind === 'band' ? (
              <SectionBand label={item.label} count={String(item.count)} />
            ) : item.kind === 'voter' ? (
              <View style={{ paddingTop: spacing.md }}>
                <VoterRow voter={item.voter} open={item.voter.id === openId} onToggle={onToggle} onGroup={onGroup} onPatch={onPatch}
                  taskVisit={tracksVisits(task) ? { done: isVisited(task, item.voter.id), name: task!.name, onMet: () => onMet(item.voter) } : undefined}
                  leaving={keepId === item.voter.id && (isLeaving(item.voter, f, q) || willLeave(item.voter, task, visitTab, groupPicked))}
                  sameCount={perHouse.get(hkeys.get(item.voter.id) ?? '') ?? 0}
                  onSameAddress={(raw) => router.push({ pathname: housePath as never, params: { no: hkeys.get(item.voter.id) ?? raw, from: title, ...(admin ? { booth: String(booth) } : {}) } })} />
              </View>
            ) : null
          }
        />
      )}

      <FilterSheet visible={sheet === 'filter'} onClose={() => setSheet(null)} cats={cats} onClear={() => { setF({}); setHc('all'); }}
        showLabel={mode === 'houses' ? t('easy.showN', { n: houses.length }) : t('easy.showN', { n: voters.length })} />
      <Sheet visible={sheet === 'sort'} title={t('easy.sort')} onClose={() => setSheet(null)}>
        {mode === 'voters'
          ? VOTER_SORTS.map((x, i) => <ChoiceRow key={x} title={sortWord(t, x)} selected={sort === x} last={i === VOTER_SORTS.length - 1} onPress={() => { setSort(x); setSheet(null); }} />)
          : (['sno', 'house', 'most', 'left'] as HouseSort[]).map((x, i) => <ChoiceRow key={x} title={t(`easy.hsort.${x}`)} selected={hsort === x} last={i === 3} onPress={() => { setHsort(x); setSheet(null); }} />)}
      </Sheet>
      <Toast message={toast?.msg ?? null} onUndo={toast?.undo} onHide={() => setToast(null)} />
    </Screen>
  );
}

const s = themed(() => StyleSheet.create({
  top: { gap: 10, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  modes: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg },
  mode: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 54, borderRadius: 16, borderWidth: 2, borderColor: easy.active, backgroundColor: colors.surface },
  modeOn: { backgroundColor: easy.active },
  headerBox: { gap: 10, paddingHorizontal: spacing.lg, paddingTop: spacing.xs },
  empty: { padding: 40, gap: 10, alignItems: 'center' },
  showAll: { minHeight: 52, paddingHorizontal: 22, borderRadius: 16, backgroundColor: easy.active, alignItems: 'center', justifyContent: 'center' },
  house: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginHorizontal: spacing.lg, marginTop: spacing.md, padding: spacing.md, borderRadius: 20, borderWidth: 2.5 },
  houseNo: { width: 64, minHeight: 64, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  squares: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5 },
  sq: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5 },
  // `radius` kept for future cards
  _r: { borderRadius: radius.md },
}));
