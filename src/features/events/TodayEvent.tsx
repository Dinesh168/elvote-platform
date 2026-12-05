/** Volunteer Home line "Today: 5:00 PM Outreach — Ward 3" (spec booth-issues-events-colours V3). Nothing when no event. */
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { eventsApi } from '@/api/eventsApi';
import { AppText, Icon } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, radius, spacing } from '@/design/tokens';
import { useActiveMembership } from '@/stores/session';
import { usePlaceText } from './CalendarView';
import { dayKey, hhmm, KIND_COLOR, KIND_ICON, timeLabel, todayFirst } from './logic';

export function TodayEvent() {
  const { t } = useTranslation();
  const mid = useActiveMembership()?.id ?? '';
  const today = dayKey(new Date());
  const q = useQuery({ queryKey: ['events', mid, today, today], queryFn: () => eventsApi.list(mid, today, today), enabled: !!mid, staleTime: 5 * 60_000 });
  const placeText = usePlaceText();
  const e = todayFirst(q.data?.events ?? []);
  if (!e) return null;
  const text = t('events.today', { time: timeLabel(hhmm(e.startsAt)), kind: t(`events.kind.${e.kind}`), title: e.title, place: placeText(e.place) });
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={text} onPress={() => router.push('/calendar')} style={({ pressed }) => [s.box, pressed && { opacity: 0.85 }]}>
      <View style={[s.icon, { backgroundColor: KIND_COLOR[e.kind] }]}><Icon name={KIND_ICON[e.kind]} size={22} color={colors.textOnAccent} /></View>
      <AppText variant="body" weight="semibold" style={s.flex}>{text}</AppText>
      <Icon name="chevron-forward" size={20} color={colors.textSecondary} />
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginHorizontal: spacing.lg, marginTop: spacing.md, padding: spacing.md, minHeight: 56, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.accent },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
}));
