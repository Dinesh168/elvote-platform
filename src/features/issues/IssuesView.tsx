/**
 * Booth issues (spec docs/specs/issues.md). One view for both roles:
 * - volunteer: issues of the booth chosen in the booth bar (own booths only), Report issue, edit own open issues;
 * - admin / super-admin in a team: every booth of the assembly, status tiles, booth + type filters, status, edit, delete.
 * No photos and no location (owner 2026-11-29; spec location-consent L2).
 */
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { issueRouteParams } from './routeParams'; // spec booth-page-issue I1
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/design/components/ConfirmDialog';
import { issuesApi, ISSUE_CATEGORIES, ISSUE_STATUSES, type Issue, type IssueCategory, type IssueStatus } from '@/api/issuesApi';
import { AppText, Button, ChipRow, Field, Group, Icon, LargeTitle, Screen, SegmentedControl, Select, Sheet, ShortcutTile } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, hairline, radius, spacing } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { useBooths, useBoothText } from '@/features/data';
import { TeamBar } from '@/features/shell/TeamBar';
import { setOnIssuesSynced } from '@/features/sync/engine';
import { uuid } from '@/lib/uuid';
import { usePrefs } from '@/stores/prefs';
import { useActiveMembership, useSession } from '@/stores/session';
import { useIssueOutbox, type QueuedIssue } from './outbox';
import { CATEGORY_ICON, STATUS_TONE, validTitle } from './logic';

type Who = 'volunteer' | 'admin';
export const fmtWhen = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function IssuesView({ who }: { who: Who }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const m = useActiveMembership();
  const mid = m?.id ?? '';
  const admin = who === 'admin';
  const prefBooth = usePrefs((s) => s.booth);
  const { boothLabel } = useBoothText();
  const [status, setStatus] = useState<IssueStatus | 'all'>('all');
  // spec booth-page-issue I1: opened from the admin booth page → that booth, with the form already open.
  const fromBooth = issueRouteParams(useLocalSearchParams<{ booth?: string; new?: string }>());
  const [booth, setBooth] = useState<number | null>(admin ? fromBooth.booth : null);
  const [category, setCategory] = useState<IssueCategory | null>(null);
  const [form, setForm] = useState<{ edit?: Issue } | null>(admin && fromBooth.openNew ? {} : null);
  const [open, setOpen] = useState<Issue | null>(null);
  const scopeBooth = admin ? booth : prefBooth;

  useEffect(() => { setOnIssuesSynced(() => void qc.invalidateQueries({ queryKey: ['issues'] })); }, [qc]);

  const filter = { booth: scopeBooth ?? undefined, status: status === 'all' ? undefined : status, category: category ?? undefined };
  const q = useInfiniteQuery({
    queryKey: ['issues', mid, filter],
    queryFn: ({ pageParam }) => issuesApi.list(mid, { ...filter, before: pageParam ?? undefined }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next,
    enabled: !!mid,
  });
  const issues = useMemo(() => (q.data?.pages ?? []).flatMap((p) => p.issues), [q.data]);
  const counts = q.data?.pages[0]?.counts;

  const queued = useIssueOutbox((s) => s.items).filter((x) => x.mid === mid && (scopeBooth == null || x.issue.booth === scopeBooth));
  const problems = useIssueOutbox((s) => s.problems).filter((x) => x.item.mid === mid);
  const refresh = () => void qc.invalidateQueries({ queryKey: ['issues', mid] });

  // On phones the team bar replaces the top bar, so the Report button goes into the team bar too (fix 2026-12-03).
  const reportBtn = <Button kind="filled" compact label={`+ ${t('issues.report')}`} onPress={() => setForm({})} />;
  const header = admin ? <TeamBar trailing={reportBtn} /> : undefined;
  return (
    <Screen width="medium" header={header} back={admin ? undefined : t('tabs.home')} trailing={reportBtn}>
      <LargeTitle title={t('issues.title')} subtitle={admin ? t('issues.subAll') : t('issues.sub', { no: prefBooth })} />
      <View style={s.pad}>
        {admin ? (
          <View style={s.tiles}>
            {ISSUE_STATUSES.map((st) => (
              <View key={st} style={s.flex}>
                <ShortcutTile icon={st === 'resolved' ? 'checkmark-circle' : st === 'open' ? 'alert-circle' : 'time'} num={String(counts?.[st] ?? 0)}
                  word={t(`issues.status.${st}`)} tone={STATUS_TONE[st]} onPress={() => setStatus(status === st ? 'all' : st)} />
              </View>
            ))}
          </View>
        ) : (
          <SegmentedControl<IssueStatus | 'all'> label={t('issues.title')} value={status} onChange={setStatus}
            options={[{ value: 'all', label: t('issues.all') }, { value: 'open', label: t('issues.status.open') }, { value: 'resolved', label: t('issues.status.resolved') }]} />
        )}
        {admin ? <BoothFilter value={booth} onChange={setBooth} /> : null}
        {admin ? (
          <ChipRow chips={[{ key: 'all', label: t('issues.allTypes'), selected: !category, onPress: () => setCategory(null) },
            ...ISSUE_CATEGORIES.map((c) => ({ key: c, label: t(`issues.cat.${c}`), icon: CATEGORY_ICON[c], selected: category === c, onPress: () => setCategory(category === c ? null : c) }))]} />
        ) : null}
        <Button kind="filled" block label={`+ ${t('issues.report')}`} onPress={() => setForm({})} />
      </View>

      {problems.map((p) => (
        <View key={p.item.issue.id} style={[s.card, s.problem]} accessibilityRole="alert">
          <AppText variant="headline" color={colors.danger}>{`${t('issues.problemTitle')}: ${p.item.issue.title}`}</AppText>
          <AppText variant="callout">{p.message}</AppText>
          <View style={s.acts}>
            <Button kind="plain" compact label={t('issues.dismiss')} onPress={() => useIssueOutbox.getState().dismiss(p.item.issue.id)} />
            <Button kind="tinted" compact label={t('issues.retry')} onPress={() => useIssueOutbox.getState().retry(p.item.issue.id)} />
          </View>
        </View>
      ))}

      {!q.data ? (
        <QueryState loading={q.isLoading} error={q.isError} err={q.error} onRetry={() => void q.refetch()} />
      ) : issues.length === 0 && queued.length === 0 ? (
        <AppText variant="callout" color={colors.textSecondary} align="center" style={s.empty}>{t('issues.empty')}</AppText>
      ) : (
        <Group>
          {queued.map((x) => <QueuedRow key={x.issue.id} x={x} boothLabel={boothLabel} />)}
          {issues.map((it, i) => (
            <Pressable key={it.id} accessibilityRole="button" onPress={() => setOpen(it)}
              accessibilityLabel={`${it.title}, ${t(`issues.status.${it.status}`)}, ${t(`issues.cat.${it.category}`)}, ${boothLabel(it.booth)}`}
              style={({ pressed }) => [s.row, i < issues.length - 1 && s.divider, pressed && { backgroundColor: colors.pressed }]}>
              <Icon name={CATEGORY_ICON[it.category]} size={26} color={colors.accent} />
              <View style={s.flex}>
                <AppText variant="headline">{it.title}</AppText>
                <AppText variant="callout" color={colors.textSecondary}>{`${t(`issues.cat.${it.category}`)} · ${boothLabel(it.booth)}`}</AppText>
                <AppText variant="footnote" color={colors.textSecondary}>{t('issues.by', { name: it.createdBy.name, role: t(`issues.role.${it.createdBy.role}`), when: fmtWhen(it.createdAt) })}</AppText>
              </View>
              <StatusChip status={it.status} />
            </Pressable>
          ))}
        </Group>
      )}
      {q.hasNextPage ? <View style={s.pad}><Button kind="tinted" block label={t('issues.more')} disabled={q.isFetchingNextPage} onPress={() => void q.fetchNextPage()} /></View> : null}

      {form ? <IssueForm who={who} mid={mid} edit={form.edit} defaultBooth={scopeBooth ?? m?.booths?.[0] ?? null} onDone={(changed) => { setForm(null); setOpen(null); if (changed) refresh(); }} /> : null}
      {open && !form ? <IssueSheet who={who} mid={mid} issue={open} boothLabel={boothLabel} onEdit={() => setForm({ edit: open })} onDone={(changed) => { setOpen(null); if (changed) refresh(); }} /> : null}
    </Screen>
  );
}

export function StatusChip({ status }: { status: IssueStatus }) {
  const { t } = useTranslation();
  const c = status === 'resolved' ? colors.success : status === 'open' ? colors.danger : colors.warning;
  return (
    <View style={[s.chip, { borderColor: c }]}>
      <AppText variant="caption" weight="semibold" color={c}>{t(`issues.status.${status}`)}</AppText>
    </View>
  );
}

export function QueuedRow({ x, boothLabel }: { x: QueuedIssue; boothLabel: (n: number) => string }) {
  const { t } = useTranslation();
  return (
    <View style={[s.row, s.divider]} accessibilityLabel={`${x.issue.title}, ${t('issues.waiting')}`}>
      <Icon name="cloud-upload-outline" size={26} color={colors.warning} />
      <View style={s.flex}>
        <AppText variant="headline">{x.issue.title}</AppText>
        <AppText variant="callout" color={colors.textSecondary}>{`${t(`issues.cat.${x.issue.category}`)} · ${boothLabel(x.issue.booth)}`}</AppText>
      </View>
      <AppText variant="caption" weight="semibold" color={colors.warning}>{t('issues.waiting')}</AppText>
    </View>
  );
}

function BoothFilter({ value, onChange }: { value: number | null; onChange: (n: number | null) => void }) {
  const { t } = useTranslation();
  const opts = useBoothOptions();
  return (
    <Select<string> label={t('issues.booth')} searchable value={value == null ? 'all' : String(value)}
      options={[{ value: 'all', label: t('issues.allBooths') }, ...opts]} onChange={(v) => onChange(v === 'all' ? null : Number(v))} />
  );
}

/** Booths the person can pick: the volunteer's own, or every booth of the assembly for an admin. */
function useBoothOptions() {
  const m = useActiveMembership();
  const { boothLabel } = useBoothText();
  const all = (useBooths().data ?? []).map((b) => b.no);
  const nos = m?.role === 'admin' ? all : m?.booths ?? [];
  return nos.map((n) => ({ value: String(n), label: boothLabel(n) }));
}
/** fixedBooth: opened from a booth page (spec booth-issues-events-colours A2): no booth picker. */
export function IssueForm({ who, mid, edit, defaultBooth, fixedBooth, onDone }: { who: Who; mid: string; edit?: Issue; defaultBooth: number | null; fixedBooth?: number; onDone: (changed: boolean) => void }) {
  const { t } = useTranslation();
  const userName = useSession((s) => s.me?.user.name) ?? '';
  const opts = useBoothOptions();
  const { boothLabel } = useBoothText();
  const [booth, setBooth] = useState<string | null>(edit ? String(edit.booth) : fixedBooth != null ? String(fixedBooth) : defaultBooth != null ? String(defaultBooth) : null);
  const [category, setCategory] = useState<IssueCategory | null>(edit?.category ?? null);
  const [title, setTitle] = useState(edit?.title ?? '');
  const [details, setDetails] = useState(edit?.details ?? '');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const titleErr = tried && !validTitle(title) ? t('issues.tooShort') : null;
  const catErr = tried && !category ? t('issues.pickCategory') : null;

  const save = async () => {
    setTried(true);
    if (!validTitle(title) || !category || !booth) return;
    setBusy(true);
    setErr(null);
    try {
      if (edit) {
        await issuesApi.update(mid, edit.id, { title: title.trim(), details: details.trim() || null, category });
      } else {
        const issue = { id: uuid(), booth: Number(booth), category, title: title.trim(), ...(details.trim() ? { details: details.trim() } : {}), clientAt: new Date().toISOString() };
        try {
          await issuesApi.create(mid, issue);
        } catch (e) {
          // spec issues O3: no connection → keep it on the phone; the sync engine sends it later.
          if ((e as { status?: number }).status === 0) useIssueOutbox.getState().add({ mid, issue, by: userName });
          else throw e;
        }
      }
      onDone(true);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible title={edit ? t('issues.edit') : t('issues.new')} onClose={() => onDone(false)}>
      <View style={s.form}>
        {!edit && fixedBooth == null ? <Select<string> label={t('issues.booth')} searchable={who === 'admin'} value={booth} options={opts} onChange={setBooth} /> : null}
        {!edit && fixedBooth != null ? <AppText variant="headline">{boothLabel(fixedBooth)}</AppText> : null}
        <AppText variant="headline">{t('issues.category')}</AppText>
        <ChipRow chips={ISSUE_CATEGORIES.map((c) => ({ key: c, label: t(`issues.cat.${c}`), icon: CATEGORY_ICON[c], selected: category === c, onPress: () => setCategory(c) }))} />
        {catErr ? <AppText variant="callout" color={colors.danger}>{catErr}</AppText> : null}
        <Field label={t('issues.titleLabel')} hint={t('issues.titleHint')} value={title} onChangeText={setTitle} maxLength={120} error={titleErr} />
        <Field label={t('issues.details')} value={details} onChangeText={setDetails} maxLength={1000} multiline numberOfLines={4} />
        {err ? <AppText variant="callout" color={colors.danger} accessibilityRole="alert">{err}</AppText> : null}
        <Button kind="filled" block label={t('issues.save')} disabled={busy} onPress={() => void save()} />
      </View>
    </Sheet>
  );
}

export function IssueSheet({ who, mid, issue, boothLabel, onEdit, onDone }: { who: Who; mid: string; issue: Issue; boothLabel: (n: number) => string; onEdit: () => void; onDone: (changed: boolean) => void }) {
  const { t } = useTranslation();
  const admin = who === 'admin';
  const [cur, setCur] = useState(issue);
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);
  const canEdit = admin || (cur.mine && cur.status === 'open');
  const setStatus = (st: IssueStatus) => {
    setErr(null);
    void issuesApi.update(mid, cur.id, { status: st }).then((x) => { setCur(x); setChanged(true); }, (e: Error) => setErr(e.message));
  };
  const remove = () => {
    setConfirm(false);
    void issuesApi.remove(mid, cur.id).then(() => onDone(true), (e: Error) => setErr(e.message));
  };
  return (
    <Sheet visible title={cur.title} onClose={() => onDone(changed)}
      footer={t('issues.by', { name: cur.createdBy.name, role: t(`issues.role.${cur.createdBy.role}`), when: fmtWhen(cur.createdAt) })}>
      <View style={s.form}>
        <View style={s.head}>
          <Icon name={CATEGORY_ICON[cur.category]} size={24} color={colors.accent} />
          <AppText variant="body" style={s.flex}>{`${t(`issues.cat.${cur.category}`)} · ${boothLabel(cur.booth)}`}</AppText>
          <StatusChip status={cur.status} />
        </View>
        {cur.details ? <AppText variant="body">{cur.details}</AppText> : null}
        {/* spec booth-issues-events-colours A3: admins and volunteers (own booths; the server checks) set the status. */}
        <SegmentedControl<IssueStatus> label={t('issues.setStatus')} value={cur.status} onChange={setStatus}
          options={ISSUE_STATUSES.map((st) => ({ value: st, label: t(`issues.status.${st}`) }))} />
        {cur.updatedBy && cur.updatedAt !== cur.createdAt ? (
          <AppText variant="footnote" color={colors.textSecondary}>{t('issues.changedBy', { status: t(`issues.status.${cur.status}`), name: cur.updatedBy.name, when: fmtWhen(cur.updatedAt) })}</AppText>
        ) : null}
        {err ? <AppText variant="callout" color={colors.danger} accessibilityRole="alert">{err}</AppText> : null}
        <View style={s.acts}>
          {canEdit ? <Button kind="tinted" compact label={t('issues.edit')} onPress={onEdit} /> : null}
          {admin ? <Button kind="danger" compact label={t('issues.delete')} onPress={() => setConfirm(true)} /> : null}
        </View>
      </View>
      <ConfirmDialog visible={confirm} title={t('issues.deleteTitle')} message={t('issues.deleteText')} onDismiss={() => setConfirm(false)}
        actions={[{ label: t('common.cancel'), style: 'cancel', onPress: () => setConfirm(false) }, { label: t('issues.delete'), style: 'destructive', onPress: remove }]} />
    </Sheet>
  );
}

const s = themed(() => StyleSheet.create({
  pad: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.md },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  empty: { padding: spacing.xxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, backgroundColor: colors.surface, minHeight: 64 },
  divider: { borderBottomWidth: hairline, borderBottomColor: colors.separator },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, borderWidth: 1.5 },
  card: { marginHorizontal: spacing.lg, marginTop: spacing.md, padding: spacing.lg, borderRadius: radius.lg, gap: spacing.xs },
  problem: { backgroundColor: colors.dangerTint },
  acts: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end' },
  form: { padding: spacing.lg, gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
}));
