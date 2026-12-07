import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useBoothText } from '@/features/data';
import { themed } from '@/design/theme';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/design/components/ConfirmDialog';
import { adminApi, type TeamMember } from '@/api/adminApi';
import { AppText, Button, ChipRow, ChoiceRow, DataTable, Field, Group, Icon, LargeTitle, Row, Screen, SegmentedControl, Sheet, ToolRow, type Column } from '@/design/components';
import { useWide } from '@/design/layout';
import { colors, radius, spacing } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { useActiveMembership } from '@/stores/session';
import { TeamBar } from '@/features/shell/TeamBar';
import { SyncBadge } from '@/features/sync/SyncBadge';
import { VolunteerSummarySheet } from '@/features/team/VolunteerSummary';
import { AdminBoothSheet } from '@/features/team/AdminBoothSheet';
import { ArrivedBack } from '@/features/shell/ArrivedBack';

type Tab = 'pending' | 'approved' | 'rejected';

/** “5 min ago” style time (for last sync). */
function ago(iso: string): string {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (m < 1) return 'now';
  if (m < 60) return `${m} min`;
  if (m < 48 * 60) return `${Math.round(m / 60)} h`;
  return `${Math.round(m / 1440)} d`;
}

/** A-TEAM-1/2: volunteers list and approvals (confirm or edit booths → Approve / Reject with reason). */
export default function Team() {
  const { t } = useTranslation();
  const m = useActiveMembership();
  const mid = m?.id ?? '';
  const qc = useQueryClient();
  // spec easy-redesign A7: opened from a booth's numbers → that booth's approved volunteers.
  const { booth: boothParam } = useLocalSearchParams<{ booth?: string }>();
  const boothNo = Number(boothParam) > 0 ? Number(boothParam) : null;
  const [tab, setTab] = useState<Tab>(boothNo ? 'approved' : 'pending');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'today' | 'least' | 'name' | 'booth'>('today');
  const [act, setAct] = useState<'all' | 'out' | 'quiet'>('all');
  const [sortSheet, setSortSheet] = useState(false);
  const [open, setOpen] = useState<TeamMember | null>(null);
  // spec volunteer-summary A1: an approved person opens their summary; calling stays one tap on the row.
  const [summary, setSummary] = useState<TeamMember | null>(null);
  const dial = (p: TeamMember) => void Linking.openURL(`tel:${p.mobile}`);
  // spec admin-booths AB19: in the phone row's action bar (`bar`) the buttons are tinted and share the width equally.
  const callButton = (p: TeamMember, bar?: boolean) => (p.mobile ? (
    <Button kind={bar ? 'tinted' : 'plain'} style={bar ? s.barBtn : undefined} compact icon={<Icon name="call" size={18} color={colors.accent} />} label={t('vsum.call')} a11yLabel={t('vsum.callName', { name: p.name })} onPress={() => dial(p)} />
  ) : null);
  // spec disable-volunteer D1: disable (after confirm) / enable a volunteer.
  const [disabling, setDisabling] = useState<TeamMember | null>(null);
  const [pauseErr, setPauseErr] = useState<string | null>(null);
  const setPaused = (p: TeamMember, paused: boolean) => {
    setPauseErr(null);
    void adminApi.setPaused(mid, p.membershipId, paused).then(
      () => qc.invalidateQueries({ queryKey: ['team', mid] }),
      (e: Error) => setPauseErr(e.message),
    );
  };
  const pauseButton = (p: TeamMember, bar?: boolean) => (p.role !== 'volunteer' ? null : p.paused ? (
    <Button kind="success" style={bar ? s.barBtn : undefined} compact label={t('dv.enable')} a11yLabel={`${t('dv.enable')} ${p.name}`} onPress={() => setPaused(p, false)} />
  ) : (
    <Button kind={bar ? 'tinted' : 'plain'} style={bar ? s.barBtn : undefined} compact label={t('dv.disable')} a11yLabel={`${t('dv.disable')} ${p.name}`} onPress={() => setDisabling(p)} />
  ));
  const q = useQuery({ queryKey: ['team', mid, tab, search], queryFn: () => adminApi.team(mid, tab, search || undefined), enabled: !!mid });
  const pendingQ = useQuery({ queryKey: ['team', mid, 'pending', ''], queryFn: () => adminApi.team(mid, 'pending'), enabled: !!mid });
  const pendingN = pendingQ.data?.length ?? 0;
  // spec dec06-fixes I11: how many are approved (tab) and how many volunteers the team has (title).
  const approvedQ = useQuery({ queryKey: ['team', mid, 'approved', ''], queryFn: () => adminApi.team(mid, 'approved'), enabled: !!mid });
  const volN = approvedQ.data ? approvedQ.data.filter((p) => p.role === 'volunteer').length : undefined;
  const rows = (q.data ?? [])
    .filter((p) => (!boothNo || p.booths.includes(boothNo)) && (tab !== 'approved' || act === 'all' || (act === 'out' ? p.contactedToday > 0 : p.contactedToday === 0)))
    .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'booth' ? (a.booths[0] ?? 0) - (b.booths[0] ?? 0) : sort === 'least' ? a.contactedTotal - b.contactedTotal : b.contactedToday - a.contactedToday || b.contactedTotal - a.contactedTotal));
  // spec dec06-fixes I11b: volunteers and admins counted apart, so "Volunteers" here = the dashboard's Volunteers.
  const volRows = rows.filter((p) => p.role === 'volunteer');
  const adminRows = rows.filter((p) => p.role !== 'volunteer');
  const sections = tab === 'approved'
    ? [{ key: 'v', header: t('admin.nVolunteers', { count: volRows.length }), rows: volRows }, { key: 'a', header: t('admin.nAdmins', { count: adminRows.length }), rows: adminRows }].filter((x) => x.rows.length)
    : [{ key: 'all', header: undefined as string | undefined, rows }];
  const splitLine = [t('admin.nVolunteers', { count: volRows.length }), adminRows.length ? t('admin.nAdmins', { count: adminRows.length }) : ''].filter(Boolean).join(' · ');
  const wide = useWide();
  // spec feature-switches F1: Volunteer summary and Team messages can be switched off (then a tap calls, as before).
  const vsumOn = m?.features?.vsummary !== false;
  const msgOn = m?.features?.messages !== false;
  // spec admin-booths AB15 / D4: approved volunteers' booths, unless the provider switched it off for this team.
  const boothsOn = m?.features?.editBooths !== false;
  const [boothsFor, setBoothsFor] = useState<TeamMember | null>(null);
  const boothButton = (p: TeamMember, bar?: boolean) => (p.role === 'volunteer' && boothsOn ? (
    <Button kind={bar ? 'tinted' : 'plain'} style={bar ? s.barBtn : undefined} compact label={t('ab.button')} a11yLabel={`${t('ab.button')} ${p.name}`} onPress={() => setBoothsFor(p)} />
  ) : null);
  const press = (p: TeamMember) => (tab === 'pending' ? setOpen(p) : tab === 'approved' && vsumOn ? setSummary(p) : p.mobile ? dial(p) : undefined);
  const cols: Column<TeamMember>[] = [
    { key: 'name', label: t('admin.col.name'), value: (p) => p.name, flex: 2 },
    { key: 'mobile', label: t('admin.col.mobile'), value: (p) => (p.mobile ? `+91 ${p.mobile}` : '—'), flex: 1.4 },
    { key: 'booths', label: t('admin.col.booth'), value: (p) => p.booths.join(', '), flex: tab === 'approved' ? 1.6 : 1.2,
      // spec admin-booths AB19: the Booths button sits next to the numbers it changes.
      ...(tab === 'approved' ? { render: (p: TeamMember) => (
        <View style={s.acts} testID={`team-booth-${p.membershipId}`}>
          <AppText variant="callout" style={s.flex} numberOfLines={2}>{p.booths.join(', ')}</AppText>
          {boothButton(p)}
        </View>
      ) } : {}) },
    ...(tab === 'approved'
      ? [
          { key: 'today', label: t('admin.col.today'), value: (p: TeamMember) => p.contactedToday, align: 'right' as const },
          { key: 'total', label: t('admin.col.contacted'), value: (p: TeamMember) => p.contactedTotal, align: 'right' as const },
          // Sync-modes S9: last sync and changes still on the volunteer's phone (as reported at their last sync).
          { key: 'sync', label: t('admin.col.lastSync'), flex: 1.3, value: (p: TeamMember) => p.lastSyncAt ?? '', render: (p: TeamMember) => <AppText variant="callout" tabular>{p.lastSyncAt ? ago(p.lastSyncAt) : t('admin.col.neverSynced')}</AppText> },
          { key: 'unsent', label: t('admin.col.unsent'), value: (p: TeamMember) => p.unsent ?? 0, align: 'right' as const, render: (p: TeamMember) => <AppText variant="callout" tabular color={p.unsent ? colors.warning : colors.text}>{String(p.unsent ?? 0)}</AppText> },
          { key: 'access', label: t('dv.access'), sortable: false, flex: 1, value: (p: TeamMember) => (p.paused ? 1 : 0), render: (p: TeamMember) => <View style={s.acts} testID={`team-access-${p.membershipId}`}>{pauseButton(p)}</View> },
          { key: 'call', label: t('vsum.call'), sortable: false, flex: 1, value: () => '', render: (p: TeamMember) => callButton(p) },
        ]
      : tab === 'rejected'
        ? [{ key: 'reason', label: t('admin.rejectReason'), value: (p: TeamMember) => p.rejectReason ?? '—', flex: 2 }]
        : [{ key: 'act', label: '', sortable: false, value: () => '', flex: 1, align: 'right' as const, render: () => <AppText variant="callout" weight="semibold" color={colors.accent}>{t('admin.review')}</AppText> }]),
  ];

  return (
    <Screen header={<><ArrivedBack /><TeamBar trailing={<SyncBadge />} /></>}>
      <LargeTitle title={t('admin.tabs.team')} subtitle={m ? [t('admin.acTitle', { no: m.acNo, name: m.acName }), volN !== undefined ? t('admin.nVolunteers', { count: volN }) : ''].filter(Boolean).join(' · ') : undefined} />
      <View style={s.pad}>
        {/* spec notifications N3 */}
        {msgOn ? (
        <Button kind="tinted" icon={<Icon name="megaphone" size={20} color={colors.accent} />} label={t('tmsg.button')} onPress={() => router.push('/admin/message')} />
        ) : null}
        <SegmentedControl<Tab>
          label={t('admin.tabs.team')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'pending', label: `${t('admin.pendingShort')}${pendingN ? ` (${pendingN})` : ''}` },
            { value: 'approved', label: t('admin.approved') },
            { value: 'rejected', label: t('admin.rejected') },
          ]}
        />
        {tab !== 'pending' ? <Field label={t('admin.searchTeam')} value={search} onChangeText={setSearch} autoCorrect={false} /> : null}
        {tab === 'approved' ? (
          <ChipRow chips={(['all', 'out', 'quiet'] as const).map((k) => ({ key: k, label: t(`easy.act.${k}`), selected: act === k, tone: k === 'out' ? 'our' as const : k === 'quiet' ? 'opp' as const : undefined,
            count: (q.data ?? []).filter((p) => p.role === 'volunteer' && (!boothNo || p.booths.includes(boothNo)) && (k === 'all' || (k === 'out' ? p.contactedToday > 0 : p.contactedToday === 0))).length, onPress: () => setAct(k) }))} />
        ) : null}
      </View>
      {tab === 'approved' ? <ToolRow sortWord={t(`easy.tsort.${sort}`)} onSort={() => setSortSheet(true)} /> : null}
      {pauseErr ? <AppText variant="callout" color={colors.danger} style={s.pad} accessibilityRole="alert">{pauseErr}</AppText> : null}
      {boothNo ? <AppText variant="callout" weight="bold" color={colors.textSecondary} style={s.pad}>{t('easy.boothNo', { no: boothNo })}</AppText> : null}
      {!q.data ? (
        <QueryState loading={q.isLoading} error={q.isError} err={q.error} onRetry={() => void q.refetch()} />
      ) : rows.length === 0 ? (
        <AppText variant="callout" color={colors.textSecondary} align="center" style={s.empty}>{tab === 'pending' ? t('admin.noPending') : '—'}</AppText>
      ) : wide ? (
        <View style={s.tableGap}>
          {tab === 'approved' ? <AppText variant="callout" weight="bold" color={colors.textSecondary}>{splitLine}</AppText> : null}
          <DataTable columns={cols} rows={rows} rowKey={(p) => p.membershipId} onRowPress={press} rowA11y={(p) => [p.name, p.mobile ? `+91 ${p.mobile}` : null].filter(Boolean).join(', ')} />
        </View>
      ) : (
        <>
        {/* spec dec06-fixes I11b: approved people in two groups, Volunteers (the dashboard's number) and Admins */}
        {sections.map((sec) => (
        <Group key={sec.key} header={sec.header}>
          {sec.rows.map((p, i) => (
            <Row
              key={p.membershipId}
              title={p.paused ? `${p.name} · ${t('dv.disabled')}` : p.name}
              subtitle={tab === 'approved'
                ? `${t('common.booth', { no: p.booths.join(', ') })} · ${t('admin.todayTotal', { today: p.contactedToday, total: p.contactedTotal })}\n${t('admin.col.syncLine', { time: p.lastSyncAt ? ago(p.lastSyncAt) : t('admin.col.neverSynced'), n: p.unsent ?? 0 })}`
                : [p.mobile ? `+91 ${p.mobile}` : null, t('common.booth', { no: p.booths.join(', ') }), p.rejectReason].filter(Boolean).join(' · ')}
              // spec flow-fixes O1: approve in one tap; Review opens the sheet to change booths or reject.
              trailing={tab === 'pending' ? (
                <View style={s.acts}>
                  <Button kind="plain" compact label={t('admin.review')} onPress={() => setOpen(p)} a11yLabel={`${t('admin.review')} ${p.name}`} />
                  {p.booths.length ? (
                    <Button kind="success" compact label={t('admin.approve')} a11yLabel={`${t('admin.approve')} ${p.name}`}
                      onPress={() => void adminApi.approve(mid, p.membershipId, p.booths).then(() => qc.invalidateQueries({ queryKey: ['team', mid] }))} />
                  ) : null}
                </View>
              ) : undefined}
              // spec admin-booths AB19: Call · Booths · Disable in a bar under the text, outside the row's tap area.
              actions={tab === 'approved' && (p.mobile || p.role === 'volunteer') ? (
                <View style={s.bar} testID={`team-actions-${p.membershipId}`}>{callButton(p, true)}{boothButton(p, true)}{pauseButton(p, true)}</View>
              ) : undefined}
              onPress={tab === 'pending' ? undefined : tab === 'approved' && vsumOn ? () => setSummary(p) : p.mobile ? () => dial(p) : undefined}
              last={i === sec.rows.length - 1}
            />
          ))}
        </Group>
        ))}
        </>
      )}
      <Sheet visible={sortSheet} title={t('easy.sort')} onClose={() => setSortSheet(false)}>
        {(['today', 'least', 'name', 'booth'] as const).map((x, i) => <ChoiceRow key={x} title={t(`easy.tsort.${x}`)} selected={sort === x} last={i === 3} onPress={() => { setSort(x); setSortSheet(false); }} />)}
      </Sheet>
      <ConfirmDialog
        visible={!!disabling}
        title={t('dv.confirmTitle', { name: disabling?.name ?? '' })}
        message={t('dv.confirmText')}
        onDismiss={() => setDisabling(null)}
        actions={[
          { label: t('common.cancel'), style: 'cancel', onPress: () => setDisabling(null) },
          { label: t('dv.disable'), style: 'destructive', onPress: () => { if (disabling) setPaused(disabling, true); setDisabling(null); } },
        ]}
      />
      {summary ? <VolunteerSummarySheet person={summary} onClose={() => setSummary(null)} /> : null}
      {boothsFor ? <AdminBoothSheet mid={mid} person={boothsFor} team={approvedQ.data ?? []} onClose={() => setBoothsFor(null)} /> : null}
      {open ? (
        <ApproveSheet
          mid={mid}
          member={open}
          acBooths={[]}
          onDone={() => {
            setOpen(null);
            void qc.invalidateQueries({ queryKey: ['team', mid] });
          }}
        />
      ) : null}
    </Screen>
  );
}

function ApproveSheet({ mid, member, onDone }: { mid: string; member: TeamMember; acBooths: number[]; onDone: () => void }) {
  const { boothLabel } = useBoothText();
  const { t } = useTranslation();
  const boothsQ = useQuery({ queryKey: ['acBooths', mid], queryFn: () => adminApi.map(mid) });
  const [booths, setBooths] = useState<number[]>(member.booths);
  const [reason, setReason] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toggle = (no: number) => setBooths((b) => (b.includes(no) ? b.filter((x) => x !== no) : [...b, no].sort((a, c) => a - c)));
  const run = (fn: () => Promise<unknown>) => fn().then(onDone, (e: Error) => setError(e.message));
  return (
    <Sheet visible title={member.name} onClose={onDone} footer={[member.mobile ? `+91 ${member.mobile}` : null, member.epic ? `EPIC ${member.epic}` : null].filter(Boolean).join(' · ')}>
      <View style={s.sheet}>
        <AppText variant="footnote" color={colors.textSecondary}>{t('admin.boothsTap').toLocaleUpperCase()}</AppText>
        <View style={s.chips}>
          {(boothsQ.data ?? []).map((b) => {
            const on = booths.includes(b.no);
            return (
              <Pressable key={b.no} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={boothLabel(b.no, b.name)} onPress={() => toggle(b.no)} style={[s.chip, on && s.chipOn]}>
                <AppText variant="callout" weight="semibold" color={on ? colors.textOnAccent : colors.text}>{`${on ? '✓ ' : ''}${b.no}`}</AppText>
              </Pressable>
            );
          })}
        </View>
        {rejecting ? <Field label={t('admin.rejectReason')} value={reason} onChangeText={setReason} autoFocus /> : null}
        {error ? <AppText variant="footnote" color={colors.danger}>{error}</AppText> : null}
        <View style={s.row}>
          <Button kind="tinted" style={s.flex} label={t('admin.reject')} disabled={rejecting && reason.trim().length < 2}
            onPress={() => (rejecting ? void run(() => adminApi.reject(mid, member.membershipId, reason.trim())) : setRejecting(true))} />
          <Button kind="success" style={s.flex} label={t('admin.approve')} disabled={!booths.length} onPress={() => void run(() => adminApi.approve(mid, member.membershipId, booths))} />
        </View>
      </View>
    </Sheet>
  );
}

const s = themed(() => StyleSheet.create({
  acts: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bar: { flex: 1, flexDirection: 'row', gap: spacing.sm },
  barBtn: { flex: 1 },
  tableGap: { marginTop: spacing.xl },
  pad: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.md },
  empty: { padding: spacing.xxl },
  sheet: { padding: spacing.lg, gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minWidth: 56, height: 40, paddingHorizontal: spacing.md, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill },
  chipOn: { backgroundColor: colors.accent },
  row: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
}));
