/**
 * Volunteer Home (spec easy-redesign V2): one big "Go to a house" button, "Open last house", the where bar and the
 * shortcut numbers in groups (Voters, Houses, Phone numbers, Age wise, Gender wise, Not living here). Every number opens its list.
 */
import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Group, IconSquare, Row, Screen, ShortcutTile, TileGroup } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, easy, spacing } from '@/design/tokens';
import { CandidateBanner } from '@/features/customers/BrandPreview';
import { QueryState } from '@/features/common/QueryState';
import { useVoters } from '@/features/data';
import {
  bandVoterPct, HOUSE_SHORTCUT, houseBandCounts, houseBandVoters, houseList, housePhone, SHORTCUT_FILTER, shortcutCounts, voterHouseKeys, type ShortcutKey,
} from '@/features/easy/logic';
import { inWhere, useWhereFor, WhereBar } from '@/features/easy/WhereBar';
import { ProgressCard } from '@/features/home/Progress';
import { useFeature, useLook } from '@/features/session/customer';
import { TeamBanner } from '@/features/shell/TeamBanner';
import { TeamBar } from '@/features/shell/TeamBar';
import { SyncBadge } from '@/features/sync/SyncBadge';
import { usePrefs } from '@/stores/prefs';
import { BoothIssuesCard } from '@/features/issues/BoothIssuesCard';
import { useActiveMembership, type FeatureKey } from '@/stores/session';
import { DirectionsButton } from '@/features/easy/Directions';

const fmt = (n: number) => n.toLocaleString('en-IN');

export default function HomeScreen() {
  const { t } = useTranslation();
  const look = useLook();
  const m = useActiveMembership();
  const tasksOn = useFeature('tasks');
  const surnamesOn = useFeature('surnames');
  const booth = usePrefs((s) => s.booth);
  // spec feature-switches F1: tile groups the super-admin can switch off (for volunteers or everyone)
  const feats = useActiveMembership()?.features;
  const fOn = (k: FeatureKey) => feats?.[k] !== false;
  const votersQ = useVoters(booth);
  const where = useWhereFor(booth);
  const all = useMemo(() => (votersQ.data ?? []).filter((v) => v.booth === booth), [votersQ.data, booth]);
  const hkeys = useMemo(() => voterHouseKeys(all), [all]);
  const scoped = useMemo(() => all.filter((v) => inWhere(v, where, hkeys)), [all, where, hkeys]);
  const c = useMemo(() => shortcutCounts(scoped), [scoped]);
  // spec phones-meetings-search A7: houses by size (houses, voters in them, % of these voters)
  const bands = useMemo(() => { const hs = houseList(scoped, hkeys); return { n: houseBandCounts(hs), v: houseBandVoters(hs) }; }, [scoped, hkeys]);
  // owner 2026-12-06: houses with / without a phone (a house has a phone when at least one voter in it has a number)
  const phoneHouses = useMemo(() => { const hs = houseList(scoped, hkeys); const w = hs.filter((h) => housePhone(h)).length; return { with: w, without: hs.length - w }; }, [scoped, hkeys]);
  const from = t('tabs.home');

  const open = (k: ShortcutKey) => {
    const hc = HOUSE_SHORTCUT[k];
    if (hc) router.push({ pathname: '/h-list', params: { mode: 'houses', hc, from } });
    else router.push({ pathname: '/h-list', params: { f: JSON.stringify(SHORTCUT_FILTER[k] ?? {}), from } });
  };
  const tile = (k: ShortcutKey, icon: string, word: string, tone?: 'our' | 'target' | 'opp' | 'grey' | 'blue', big?: boolean) => (
    <ShortcutTile key={k} icon={icon} num={fmt(c[k] ?? 0)} word={word} tone={tone} big={big} onPress={() => open(k)} />
  );

  return (
    <Screen header={<TeamBar trailing={<SyncBadge />} say={t('easy.say.home')} />} trailing={<SyncBadge />}>
      {/* spec admin-fixes-r1 V2: the team's welcome banner is the first thing on Home. */}
      <TeamBanner />
      {look?.candidateName && m ? (
        <View style={s.bannerWrap}><CandidateBanner look={{ ...look, partyName: m.partyName }} /></View>
      ) : null}
      {/* spec web-house-task-ist H1 (owner 2026-12-05): no tip card or button at the top of Home. */}
      <WhereBar voters={all} />
      {/* spec dec06-fixes I4: directions to the booth (pick one if several) */}
      <DirectionsButton />
      <ProgressCard booth={booth} />
      {/* spec phones-meetings-search A5: no team meetings for volunteers (was: today's event) */}

      {/* spec web-house-task-ist H1: no "Go to a house" / "Open last house" buttons; houses open from the Houses tiles and Voters. */}

      {!votersQ.data ? (
        <QueryState loading={votersQ.isLoading} error={votersQ.isError} err={votersQ.error} onRetry={() => void votersQ.refetch()} />
      ) : (
        <>
          <View style={s.wide}>
            <ShortcutTile icon="people" num={fmt(c.all)} word={t('easy.allVoters')} onPress={() => open('all')} big />
          </View>
          {/* spec admin-fixes-r1 A6/A7: Needs help + Migrants with the voter groups; Age wise and Gender wise. */}
          <TileGroup title={t('easy.voters')} icon="people" cols={2}>
            {[tile('our', 'thumbs-up', t('easy.oursVoters'), 'our', true), tile('target', 'swap-horizontal', t('easy.swingVoters'), 'target', true),
              tile('opp', 'thumbs-down', t('groups.opp'), 'opp', true), tile('none', 'help-circle', t('groups.none'), 'grey', true),
              tile('help', 'accessibility', t('easy.needsHelp'), 'blue', true), tile('moved', 'walk', t('em.m.moved'), 'grey', true)]}
          </TileGroup>
          {fOn('houses') ? (
          <TileGroup title={t('easy.housesTitle')} icon="home">
            {[tile('houses', 'home', t('easy.allHouses')), tile('ourHouses', 'home', t('easy.houses.our'), 'our'), tile('targetHouses', 'home', t('easy.houses.target'), 'target'),
              tile('oppHouses', 'home', t('easy.houses.opp'), 'opp'), tile('leftHouses', 'enter-outline', t('easy.notVisited'), 'grey'),
              <ShortcutTile key="hm-with" icon="call" num={fmt(phoneHouses.with)} word={t('em.m.housesMobile')} onPress={() => router.push({ pathname: '/h-list', params: { mode: 'houses', hm: 'with', from } })} />,
              <ShortcutTile key="hm-without" icon="call-outline" num={fmt(phoneHouses.without)} word={t('em.m.housesNoMobile')} tone="grey" onPress={() => router.push({ pathname: '/h-list', params: { mode: 'houses', hm: 'without', from } })} />]}
          </TileGroup>
          ) : null}
          {fOn('houses') ? (
          <TileGroup title={t('easy.g.houseSize')} icon="business" cols={2}>
            {(['xl', 'l', 'm', 's'] as const).map((b) => (
              <ShortcutTile key={b} icon={BAND_ICON[b]} num={fmt(bands.n[b])} word={t(`em.m.${BAND_KEY[b]}`)}
                pct={bandVoterPct(bands.v[b], scoped.length)} sub={t('easy.bandVoters', { count: bands.v[b], n: fmt(bands.v[b]) })}
                onPress={() => router.push({ pathname: '/h-list', params: { mode: 'houses', hs: b, from } })} />
            ))}
          </TileGroup>
          ) : null}
          {fOn('dashPhones') ? (
          <TileGroup title={t('easy.phones')} icon="call">
            {[tile('withPhone', 'call', t('easy.f.withPhone')), tile('noPhone', 'call-outline', t('easy.f.noPhone'), 'grey'), tile('phoneAdded', 'person-add', t('easy.phoneAdded')), tile('ourWithPhone', 'call', t('easy.ourWithPhone'), 'our'),
              tile('targetWithPhone', 'call', t('easy.targetWithPhone'), 'target'), tile('oppWithPhone', 'call', t('easy.oppWithPhone'), 'opp')]}
          </TileGroup>
          ) : null}
          {fOn('dashAge') ? (
          <TileGroup title={t('easy.g.age')} icon="calendar">
            {[tile('a1', 'star', t('easy.f.a1')), tile('a2', 'person', t('easy.f.a2')), tile('a3', 'person', t('easy.f.a3')), tile('a4', 'person', t('easy.f.a4'))]}
          </TileGroup>
          ) : null}
          {fOn('dashGender') ? (
          <TileGroup title={t('easy.g.gender')} icon="male-female">
            {[tile('men', 'man', t('easy.f.sexM')), tile('women', 'woman', t('easy.f.sexF'))]}
          </TileGroup>
          ) : null}
          <TileGroup title={t('easy.notLiving')} icon="walk">
            {[tile('died', 'person-remove', t('voters.res.died'), 'grey'), tile('notFound', 'help-buoy', t('voters.res.not_found'), 'grey')]}
          </TileGroup>
        </>
      )}

      {/* spec booth-issues-events-colours V1: this booth's issues */}
      <BoothIssuesCard booth={booth} who="volunteer" />

      {tasksOn || surnamesOn ? (
        <Group style={{ marginTop: spacing.lg }}>
          {tasksOn ? <Row title={t('home2.allTasks')} leading={<IconSquare name="flag" bg={colors.iconTask} />} chevron onPress={() => router.push('/tasks')} last={!surnamesOn} /> : null}
          {surnamesOn ? <Row title={t('home2.surnames')} leading={<IconSquare name="people-circle" bg={colors.accent} />} chevron onPress={() => router.push('/surnames')} last /> : null}
        </Group>
      ) : null}
    </Screen>
  );
}

/** Same icons and labels as the admin "Houses by size" tiles (METRICS housesXl…). */
const BAND_KEY = { xl: 'housesXl', l: 'housesL', m: 'housesM', s: 'housesS' } as const;
const BAND_ICON = { xl: 'business', l: 'home', m: 'home-outline', s: 'person' } as const;

const s = themed(() => StyleSheet.create({
  actions: { paddingHorizontal: spacing.lg, gap: spacing.sm, marginTop: spacing.md },
  big: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, minHeight: 76, borderRadius: 20, backgroundColor: easy.active },
  last: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 54, borderRadius: 16, borderWidth: 1.5, borderColor: easy.tileBorder, backgroundColor: colors.surface },
  wide: { paddingHorizontal: spacing.lg, marginTop: spacing.lg },
  bannerWrap: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
}));
