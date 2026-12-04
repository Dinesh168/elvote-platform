/**
 * Issues card on a booth page (spec booth-issues-events-colours A1/A2/A3, V1): counts, the 3 newest issues not fixed,
 * See all, + Add issue (booth already set). Add / open / change status all happen here without leaving the booth page.
 * Admin booth page and volunteer Home use it. Volunteers only get their own booths (the server refuses others).
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { issuesApi, ISSUE_STATUSES, type Issue } from '@/api/issuesApi';
import { AppText, Button, Icon, ShortcutTile } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, hairline, radius, spacing } from '@/design/tokens';
import { useBoothText } from '@/features/data';
import { setOnIssuesSynced } from '@/features/sync/engine';
import { useActiveMembership } from '@/stores/session';
import { IssueForm, IssueSheet, QueuedRow, StatusChip } from './IssuesView';
import { boothSummary, CATEGORY_ICON, STATUS_TONE } from './logic';
import { useIssueOutbox } from './outbox';

export function BoothIssuesCard({ booth, who }: { booth: number; who: 'admin' | 'volunteer' }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const m = useActiveMembership();
  const mid = m?.id ?? '';
  const { boothLabel } = useBoothText();
  const on = m?.features?.issues !== false;
  const q = useQuery({ queryKey: ['issues', mid, 'booth', booth], queryFn: () => issuesApi.list(mid, { booth, limit: 20 }), enabled: !!mid && on && booth > 0 });
  const queued = useIssueOutbox((s) => s.items).filter((x) => x.mid === mid && x.issue.booth === booth);
  const [form, setForm] = useState<{ edit?: Issue } | null>(null);
  const [open, setOpen] = useState<Issue | null>(null);
  useEffect(() => { setOnIssuesSynced(() => void qc.invalidateQueries({ queryKey: ['issues'] })); }, [qc]);
  if (!on || !booth) return null;

  const sum = boothSummary(q.data?.issues ?? [], q.data?.counts);
  const refresh = () => void qc.invalidateQueries({ queryKey: ['issues', mid] });
  const seeAll = () => router.push(who === 'admin' ? { pathname: '/admin/issues', params: { booth: String(booth) } } : '/issues');

  return (
    <View style={s.wrap} accessibilityLabel={t('issues.cardA11y', { booth: boothLabel(booth), open: sum.counts.open, prog: sum.counts.in_progress, fixed: sum.counts.resolved })}>
      <View style={s.head}>
        <Icon name="alert-circle" size={22} color={colors.warning} />
        <AppText variant="headline" style={s.flex}>{t('issues.inBooth')}</AppText>
        <Button kind="plain" compact label={t('issues.seeAll')} onPress={seeAll} />
      </View>
      <View style={s.tiles}>
        {ISSUE_STATUSES.map((st) => (
          <View key={st} style={s.flex}>
            <ShortcutTile icon={st === 'resolved' ? 'checkmark-circle' : st === 'open' ? 'alert-circle' : 'time'} num={String(sum.counts[st] ?? 0)}
              word={t(`issues.status.${st}`)} tone={STATUS_TONE[st]} onPress={seeAll} />
          </View>
        ))}
      </View>
      {queued.map((x) => <QueuedRow key={x.issue.id} x={x} boothLabel={boothLabel} />)}
      {q.isError ? <AppText variant="callout" color={colors.danger} style={s.pad}>{t('common.loadError')}</AppText> : null}
      {q.data && !sum.top.length && !queued.length ? <AppText variant="callout" color={colors.textSecondary} style={s.pad}>{t('issues.noneOpenHere')}</AppText> : null}
      {sum.top.map((it, i) => (
        <Pressable key={it.id} accessibilityRole="button" onPress={() => setOpen(it)}
          accessibilityLabel={`${it.title}, ${t(`issues.status.${it.status}`)}, ${t(`issues.cat.${it.category}`)}`}
          style={({ pressed }) => [s.row, i < sum.top.length - 1 && s.divider, pressed && { backgroundColor: colors.pressed }]}>
          <Icon name={CATEGORY_ICON[it.category]} size={24} color={colors.accent} />
          <AppText variant="body" weight="semibold" numberOfLines={2} style={s.flex}>{it.title}</AppText>
          <StatusChip status={it.status} />
        </Pressable>
      ))}
      <View style={s.pad}>
        <Button kind="filled" block label={`+ ${t('issues.addHere')}`} onPress={() => setForm({})} />
      </View>
      {form ? <IssueForm who={who} mid={mid} edit={form.edit} defaultBooth={booth} fixedBooth={form.edit ? undefined : booth}
        onDone={(changed) => { setForm(null); setOpen(null); if (changed) refresh(); }} /> : null}
      {open && !form ? <IssueSheet who={who} mid={mid} issue={open} boothLabel={boothLabel} onEdit={() => setForm({ edit: open })}
        onDone={(changed) => { setOpen(null); if (changed) refresh(); }} /> : null}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  wrap: { marginHorizontal: spacing.lg, marginTop: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, overflow: 'hidden', borderWidth: hairline, borderColor: colors.separator },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  tiles: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md },
  flex: { flex: 1 },
  pad: { padding: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: 56 },
  divider: { borderBottomWidth: hairline, borderBottomColor: colors.separator },
}));
