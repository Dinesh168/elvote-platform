/**
 * spec message-volunteers: the one "Message volunteers" page. Opened from Team (whole assembly), Quiet volunteers (whole
 * assembly, quiet only) or a place page (that place chosen). W1 "Send to" drop-down → W2 a drop-down with checkboxes to choose
 * several blocks / zones / booths / volunteers → W5 "Only quiet volunteers" → a ready-made message or own text → preview →
 * fixed "Send to N" button → confirm → ✓ screen. Push + Notifications; 10 a day; one per person per 12 hours.
 */
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { adminApi } from '@/api/adminApi';
import { ApiError } from '@/api/http';
import { notificationsApi } from '@/api/notificationsApi';
import { AppText, Button, Field, Icon, LargeTitle, Screen, Select } from '@/design/components';
import { ConfirmDialog } from '@/design/components/ConfirmDialog';
import { MultiSelect, type MultiOption } from '@/design/components/MultiSelect';
import { themed } from '@/design/theme';
import { colors, radius, spacing } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { useRegionalData } from '@/features/data';
import { groupsOf, useAllBoothStats } from '@/features/easy/admin/scope';
import { MAX_TEXT } from '@/features/notifications/logic';
import { useActiveMembership, useSession } from '@/stores/session';
import { deliveryLine, initialChoice, inPlace, KINDS, MESSAGES, recipients, whyOff, type From, type Kind, type Message, type Place, type Vol } from './logic';

const ICON: Record<Message, { name: string; color: string }> = {
  booth_needs_you: { name: 'home', color: colors.accent },
  days_left: { name: 'time', color: colors.danger },
  call_me: { name: 'call', color: colors.success },
  team_meeting: { name: 'people', color: colors.accent },
  send_work: { name: 'cloud-upload', color: colors.warning },
  thanks: { name: 'heart', color: colors.danger },
};

export function MessageVolunteers({ from, place, back }: { from: From; place: Place | null; back: string }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const m = useActiveMembership();
  const mid = m?.id ?? '';
  const regional = useRegionalData();
  const rows = useAllBoothStats().data?.booths ?? [];
  const teamQ = useQuery({ queryKey: ['team', mid, 'approved', ''], queryFn: () => adminApi.team(mid, 'approved'), enabled: !!mid });
  const dashQ = useQuery({ queryKey: ['dashboard', mid, '', 0], queryFn: () => adminApi.dashboard(mid), enabled: !!mid });

  const vols: Vol[] = useMemo(() => {
    const quiet = new Map((dashQ.data?.quiet ?? []).map((q) => [q.userId, q.days]));
    return (teamQ.data ?? []).filter((p) => p.role === 'volunteer' && !p.paused).map((p) => ({
      membershipId: p.membershipId, userId: p.userId, name: p.name, booths: p.booths, quiet: quiet.has(p.userId), days: quiet.get(p.userId) ?? null,
    }));
  }, [teamQ.data, dashQ.data]);
  const loaded = !!teamQ.data && !!dashQ.data && (!place?.key || rows.length > 0);

  // W4: until the admin changes anything, the choice is the one for where the page was opened.
  const start = useMemo(() => initialChoice(from, place, vols, rows), [from, place, vols, rows]);
  const [changed, setChanged] = useState<{ kind: Kind; picked: string[]; quiet: boolean } | null>(null);
  const choice = changed ?? start;
  const change = (c: Partial<typeof choice>) => setChanged({ ...choice, ...c });

  const [message, setMessage] = useState<Message | null>(from === 'team' ? 'team_meeting' : 'booth_needs_you');
  const [text, setText] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ sent: number; skipped: string[]; phones?: number; appOnly?: number } | null>(null);

  const ids = recipients(vols, rows, choice.kind, choice.picked, choice.quiet);

  // W2: the options of the second drop-down, with booths and volunteers in each.
  const volsIn = (booths: Set<number>) => vols.filter((v) => inPlace(v, booths) && (!choice.quiet || v.quiet)).length;
  const quietTag = (v: Vol) => (v.quiet ? (v.days === null ? t('mv.never') : t('mv.quietDays', { count: v.days })) : undefined);
  const options: MultiOption[] = (() => {
    if (choice.kind === 'blocks' || choice.kind === 'zones') {
      const view = choice.kind === 'blocks' ? 'block' : 'zone';
      return groupsOf(rows, view, regional).map((g) => {
        const booths = new Set(rows.filter((r) => (view === 'block' ? r.block : r.zoneId) === g.key).map((r) => r.no));
        return { value: g.key, label: g.name, subtitle: t('mv.optSub', { booths: g.booths, vols: volsIn(booths) }) };
      });
    }
    if (choice.kind === 'booths') {
      return [...rows].sort((a, b) => a.no - b.no).map((r) => ({
        value: String(r.no), label: `${r.no} · ${r.name}`, num: r.no, subtitle: t('mv.optSub', { booths: 1, vols: volsIn(new Set([r.no])) }),
      }));
    }
    if (choice.kind === 'people') {
      return vols.filter((v) => !choice.quiet || v.quiet)
        .sort((a, b) => (Math.min(...a.booths, 9999) - Math.min(...b.booths, 9999)) || a.name.localeCompare(b.name))
        .map((v) => ({ value: v.membershipId, label: v.name, subtitle: v.booths.length ? t('common.booth', { no: v.booths.join(', ') }) : undefined, tag: quietTag(v), num: v.booths[0] }));
    }
    return [];
  })();
  const chosenNames = options.filter((o) => choice.picked.includes(o.value));

  const countQ = useQuery({
    queryKey: ['mvCount', mid, ids.slice().sort().join(',')],
    queryFn: () => notificationsApi.teamMessage(mid, { audience: { kind: 'people', ids }, template: 'thanks', preview: true }),
    enabled: !!mid && ids.length > 0,
  });
  const due = ids.length ? countQ.data?.count : 0;
  const recent = typeof countQ.data?.skipped === 'number' && ids.length ? countQ.data.skipped : 0;
  const left = countQ.data?.left;
  const why = whyOff({ ticked: ids.length, due, message, text, left });

  const me = useSession((x) => x.me?.user);
  const who = [me?.name, me?.mobile ? `+91 ${me.mobile}` : null].filter(Boolean).join(' ');
  const body = message ? (['booth_needs_you', 'days_left', 'call_me'].includes(message) ? t(`mv.full.${message}`, { who }) : t(`tmsg.tpl.${message}`)) : text.trim();

  const send = async () => {
    setConfirm(false);
    setBusy(true);
    setErr(null);
    try {
      const r = await notificationsApi.teamMessage(mid, { audience: { kind: 'people', ids }, ...(message ? { template: message } : { text: text.trim() }) });
      setDone({ sent: r.sent, skipped: Array.isArray(r.skipped) ? r.skipped : [], phones: r.phones, appOnly: r.appOnly });
    } catch (e) {
      // spec message-no-limit D2: an identical message within a minute is refused; say so in the person's language.
      setErr(e instanceof ApiError && e.code === 'already_sent' ? t('mv.alreadySent') : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const close = () => (router.canGoBack() ? router.back() : router.replace('/admin/team'));

  if (done) {
    return (
      <Screen back={back} onBack={close} width="narrow">
        <View style={s.done}>
          <View style={s.doneIcon}><Icon name="checkmark" size={48} color={colors.textOnAccent} /></View>
          {/* spec message-one-page R4: how many got it on their phone, how many only in the app */}
          <AppText variant="title2" align="center" accessibilityRole="alert">{done.phones === undefined ? t('tmsg.sent', { count: done.sent }) : deliveryLine(t, done.sent, done.phones, done.appOnly ?? 0)}</AppText>
          {done.skipped.length ? <AppText variant="callout" align="center" color={colors.textSecondary}>{t('mv.skipped', { names: done.skipped.join(', ') })}</AppText> : null}
          <Button label={t('mv.done')} onPress={close} block />
          <Button kind="plain" label={t('mv.again')} onPress={() => { setDone(null); setText(''); void countQ.refetch(); }} />
        </View>
      </Screen>
    );
  }

  const kinds = KINDS.filter((k) => k === 'all' || k === 'people' || k === 'booths'
    || (k === 'blocks' && groupsOf(rows, 'block').length > 0) || (k === 'zones' && groupsOf(rows, 'zone').length > 0));

  return (
    <Screen back={back} onBack={close} width="narrow" scroll={false}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.scroll}>
        <LargeTitle title={t('mv.title')} subtitle={m ? t('admin.acTitle', { no: m.acNo, name: m.acName }) : undefined} />
        {!loaded ? (
          <QueryState loading={teamQ.isLoading || dashQ.isLoading} error={teamQ.isError || dashQ.isError} err={teamQ.error ?? dashQ.error} onRetry={() => { void teamQ.refetch(); void dashQ.refetch(); }} />
        ) : !vols.length ? (
          <AppText variant="callout" color={colors.textSecondary} align="center" style={s.empty}>{t('mv.empty')}</AppText>
        ) : (
          <>
            {/* 1 Who */}
            <Step n={1} title={t('mv.who')} />
            <View style={s.pad}>
              <Select<Kind> label={t('mv.sendTo')} value={choice.kind} onChange={(k) => change({ kind: k, picked: [] })}
                options={kinds.map((k) => ({ value: k, label: t(`mv.kind.${k}`) }))} />
              {choice.kind === 'all' ? (
                <View style={s.everyone}>
                  <Icon name="checkbox" size={26} color={colors.accent} />
                  <AppText variant="body" weight="semibold" style={s.flex}>{t('mv.everyone')}</AppText>
                </View>
              ) : (
                <>
                  <MultiSelect label={t(`mv.which.${choice.kind}`)} options={options} values={choice.picked} onChange={(p) => change({ picked: p })}
                    placeholder={t('mv.tapToChoose')} allLabel={t('mv.selectAll')} doneLabel={(n) => t('mv.doneN', { n })} moreLabel={(n) => t('mv.more', { n })} />
                  {chosenNames.length ? (
                    <View style={s.tags}>
                      {chosenNames.slice(0, 8).map((o) => (
                        <Pressable key={o.value} accessibilityRole="button" accessibilityLabel={`${t('mv.clear')} ${o.label}`}
                          onPress={() => change({ picked: choice.picked.filter((x) => x !== o.value) })} style={({ pressed }) => [s.chip, pressed && { opacity: 0.7 }]}>
                          <AppText variant="footnote" weight="semibold" numberOfLines={1} style={s.chipText}>{o.label}</AppText>
                          <Icon name="close" size={16} color={colors.textSecondary} />
                        </Pressable>
                      ))}
                      {chosenNames.length > 8 ? <AppText variant="footnote" color={colors.textSecondary} style={s.moreTag}>{t('mv.more', { n: chosenNames.length - 8 })}</AppText> : null}
                    </View>
                  ) : null}
                </>
              )}
              {/* W5 */}
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: choice.quiet }} accessibilityLabel={t('mv.quietOnly')}
                onPress={() => change({ quiet: !choice.quiet })} style={({ pressed }) => [s.quiet, pressed && { opacity: 0.7 }]}>
                <Icon name={choice.quiet ? 'checkbox' : 'square-outline'} size={26} color={choice.quiet ? colors.warning : colors.chevron} />
                <AppText variant="callout" weight="semibold" style={s.flex}>{t('mv.quietOnly')}</AppText>
              </Pressable>
              <AppText variant="title2" accessibilityLiveRegion="polite" color={ids.length ? colors.text : colors.textSecondary}>
                {ids.length ? t('mv.goes', { count: ids.length }) : t('mv.noneShown')}
              </AppText>
            </View>

            {/* 2 What */}
            <Step n={2} title={t('mv.what')} />
            <View style={s.pad}>
              <View style={s.cards}>
                {MESSAGES.map((k) => {
                  const on = message === k;
                  return (
                    <Pressable key={k} accessibilityRole="radio" accessibilityState={{ selected: on, checked: on }} onPress={() => setMessage(k)}
                      style={({ pressed }) => [s.card, on && { borderColor: ICON[k].color, backgroundColor: colors.surface }, pressed && { opacity: 0.8 }]}>
                      <Icon name={ICON[k].name} size={24} color={ICON[k].color} />
                      <AppText variant="callout" weight={on ? 'bold' : 'semibold'} style={s.flex}>{t(`mv.tpl.${k}`)}</AppText>
                      {on ? <Icon name="checkmark-circle" size={22} color={ICON[k].color} /> : null}
                    </Pressable>
                  );
                })}
                <Pressable accessibilityRole="radio" accessibilityState={{ selected: message === null, checked: message === null }} onPress={() => setMessage(null)}
                  style={({ pressed }) => [s.card, message === null && { borderColor: colors.accent, backgroundColor: colors.surface }, pressed && { opacity: 0.8 }]}>
                  <Icon name="create" size={24} color={colors.accent} />
                  <AppText variant="callout" weight={message === null ? 'bold' : 'semibold'} style={s.flex}>{t('tmsg.own')}</AppText>
                  {message === null ? <Icon name="checkmark-circle" size={22} color={colors.accent} /> : null}
                </Pressable>
              </View>
              {message === null ? (
                <Field label={t('tmsg.ownLabel')} value={text} onChangeText={setText} multiline maxLength={MAX_TEXT} autoFocus
                  hint={t('tmsg.chars', { n: text.trim().length })} style={s.text} />
              ) : null}
            </View>

            {/* 3 Preview */}
            <Step n={3} title={t('mv.preview')} />
            <View style={s.pad}>
              <View style={s.preview} accessible accessibilityLabel={`${t('mv.previewTitle')}. ${body}`}>
                <View style={s.pvIcon}><Icon name="megaphone" size={18} color={colors.textOnAccent} /></View>
                <View style={s.flex}>
                  <AppText variant="callout" weight="bold">{t('mv.previewTitle')}</AppText>
                  <AppText variant="callout" color={body ? colors.text : colors.textTertiary}>{body || '…'}</AppText>
                </View>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {loaded && vols.length ? (
        <View style={[s.bar, { paddingBottom: spacing.md + insets.bottom }]}>
          {recent && !why ? <AppText variant="footnote" color={colors.warning}>{t('mv.recent', { count: recent })}</AppText> : null}
          {left !== undefined && left <= 3 && left > 0 ? <AppText variant="footnote" color={colors.textSecondary}>{t('tmsg.left', { n: left })}</AppText> : null}
          {why ? <AppText variant="footnote" color={why === 'limit' || why === 'long' ? colors.danger : colors.textSecondary}>{t(`mv.why.${why}`)}</AppText> : null}
          {err ? <AppText variant="footnote" color={colors.danger} accessibilityRole="alert">{err}</AppText> : null}
          <Button block icon={<Icon name="send" size={20} color={colors.textOnAccent} />} label={t('mv.send', { count: due ?? ids.length })}
            disabled={!!why || busy || countQ.isFetching} onPress={() => setConfirm(true)} />
        </View>
      ) : null}

      <ConfirmDialog
        visible={confirm}
        title={t('tmsg.confirm', { count: due ?? ids.length })}
        message={`${body}\n\n${t('tmsg.confirmText')}`}
        onDismiss={() => setConfirm(false)}
        actions={[
          { label: t('common.cancel'), style: 'cancel', onPress: () => setConfirm(false) },
          { label: t('tmsg.send'), onPress: () => void send() },
        ]}
      />
    </Screen>
  );
}

function Step({ n, title }: { n: number; title: string }) {
  return (
    <View style={s.step} accessibilityRole="header">
      <View style={s.stepNo}><AppText variant="callout" weight="bold" color={colors.textOnAccent}>{String(n)}</AppText></View>
      <AppText variant="headline">{title}</AppText>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  scroll: { paddingBottom: spacing.xxxl },
  pad: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.md },
  empty: { padding: spacing.xxl },
  flex: { flex: 1 },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.xl },
  stepNo: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  everyone: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: 220, minHeight: 36, paddingHorizontal: spacing.md, borderRadius: radius.full, backgroundColor: colors.fill },
  chipText: { flexShrink: 1 },
  moreTag: { paddingHorizontal: 4 },
  quiet: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface },
  cards: { gap: spacing.sm },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56, paddingHorizontal: spacing.md, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.separator },
  text: { minHeight: 110, textAlignVertical: 'top' },
  preview: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.separator },
  pvIcon: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  bar: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator, backgroundColor: colors.bg },
  done: { padding: spacing.xl, gap: spacing.lg, alignItems: 'center', marginTop: spacing.xxl },
  doneIcon: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.success },
}));
