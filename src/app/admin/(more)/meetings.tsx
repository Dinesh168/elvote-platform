import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { eventsApi, type MeetingPlace, type MeetingStatus, type TeamEvent } from '@/api/eventsApi';
import { AppText, Group, IconSquare, LargeTitle, Row, Screen, SegmentedControl } from '@/design/components';
import { ConfirmDialog } from '@/design/components/ConfirmDialog';
import { themed } from '@/design/theme';
import { colors, spacing } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { usePlaceText } from '@/features/events/CalendarView';
import { KIND_COLOR, KIND_ICON } from '@/features/events/logic';
import { useActiveMembership } from '@/stores/session';

const STATUSES: MeetingStatus[] = ['scheduled', 'completed', 'cancelled'];

/** spec trend-meetings-places A1: the meetings behind a dashboard count (scheduled / completed / cancelled) for a place. */
export default function MeetingsList() {
  const { t, i18n } = useTranslation();
  const p = useLocalSearchParams<{ status?: string; name?: string; zone?: string; block?: string; area?: string; booth?: string }>();
  const mid = useActiveMembership()?.id ?? '';
  const [status, setStatus] = useState<MeetingStatus>(STATUSES.includes(p.status as MeetingStatus) ? (p.status as MeetingStatus) : 'scheduled');
  const place: MeetingPlace = { zone: p.zone || undefined, block: p.block || undefined, area: p.area || undefined, booth: p.booth ? Number(p.booth) : undefined };
  const q = useQuery({ queryKey: ['meetingList', mid, place, status], queryFn: () => eventsApi.summary(mid, { ...place, list: status }), enabled: !!mid });
  const placeText = usePlaceText();
  const loc = i18n.language === 'hi' ? 'hi-IN' : i18n.language === 'pa' ? 'pa-IN' : 'en-IN';
  const when = (a: string, b: string) => `${new Date(a).toLocaleString(loc, { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} – ${new Date(b).toLocaleTimeString(loc, { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })}`;
  const items = q.data?.items ?? [];
  // spec phones-meetings-search A3: tap a meeting → Cancel (upcoming only) or Delete, after a confirm.
  const qc = useQueryClient();
  const [sel, setSel] = useState<TeamEvent | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const run = (del: boolean) => {
    const e = sel;
    setSel(null);
    if (!e) return;
    void (del ? eventsApi.remove(mid, e.id) : eventsApi.cancel(mid, e.id)).then(() => {
      setErr(null);
      for (const k of ['meetingList', 'meetingSummary', 'events', 'map']) void qc.invalidateQueries({ queryKey: [k, mid] });
    }, (x: Error) => setErr(x.message));
  };
  return (
    <Screen back={t('admin.tabs.dashboard')}>
      <LargeTitle title={t('meet.title')} subtitle={p.name || t('easy.all')} />
      <View style={s.pad}>
        <SegmentedControl<MeetingStatus> label={t('meet.title')} value={status} onChange={setStatus}
          options={STATUSES.map((k) => ({ value: k, label: q.data ? `${t(`meet.${k}`)} ${q.data[k]}` : t(`meet.${k}`) }))} />
      </View>
      {!q.data ? <QueryState loading={q.isLoading} error={q.isError} err={q.error} onRetry={() => void q.refetch()} />
        : err ? <AppText variant="callout" color={colors.danger} accessibilityRole="alert" style={s.empty}>{err}</AppText>
        : !items.length ? <AppText variant="callout" color={colors.textSecondary} align="center" style={s.empty}>{t('meet.empty')}</AppText>
          : (
            <Group footer={items.length >= 200 ? t('meet.max') : undefined}>
              {items.map((e, i) => (
                <Row key={e.id} title={e.title} subtitle={`${when(e.startsAt, e.endsAt)} · ${placeText(e.place)} · ${e.contactName}`}
                  leading={<IconSquare name={KIND_ICON[e.kind]} bg={KIND_COLOR[e.kind]} />} last={i === items.length - 1} chevron onPress={() => setSel(e)} />
              ))}
            </Group>
          )}
      <ConfirmDialog visible={!!sel} title={sel?.title ?? ''} message={t(status === 'scheduled' ? 'meet.actText' : 'events.deleteText')} onDismiss={() => setSel(null)}
        actions={[
          { label: t('common.cancel'), style: 'cancel', onPress: () => setSel(null) },
          ...(status === 'scheduled' ? [{ label: t('events.cancel'), style: 'default' as const, onPress: () => run(false) }] : []),
          { label: t('events.delete'), style: 'destructive', onPress: () => run(true) },
        ]} />
    </Screen>
  );
}

const s = themed(() => StyleSheet.create({
  pad: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  empty: { padding: spacing.xxxl },
}));
