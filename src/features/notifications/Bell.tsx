/**
 * spec notifications N2: 🔔 in the top bar with the unread count (admins and volunteers). Checked every 60 s and when
 * the app comes back to the front; offline it just shows the bell.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { notificationsApi } from '@/api/notificationsApi';
import { AppText, Icon } from '@/design/components';
import { themed } from '@/design/theme';
import { colors } from '@/design/tokens';
import { badgeText } from './logic';

export const UNREAD_KEY = ['notifUnread'] as const;

export function Bell() {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: UNREAD_KEY, queryFn: notificationsApi.unread, refetchInterval: 60_000, refetchOnWindowFocus: true, retry: false });
  const n = q.data?.unread ?? 0;
  // spec web-house-task-ist T2: a new notice (e.g. a new task) reloads the task list.
  const qc = useQueryClient();
  const prev = useRef(n);
  useEffect(() => {
    if (n > prev.current) void qc.invalidateQueries({ queryKey: ['tasks'] });
    prev.current = n;
  }, [n, qc]);
  const badge = badgeText(n);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={n ? t('notif.unread', { count: n }) : t('notif.open')} hitSlop={4}
      onPress={() => router.push('/notifications')} style={({ pressed }) => [s.btn, pressed && { opacity: 0.7 }]}>
      <Icon name={n ? 'notifications' : 'notifications-outline'} size={20} color={colors.text} />
      {badge ? (
        <View style={s.badge} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <AppText variant="caption" weight="bold" color={colors.textOnAccent}>{badge}</AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  btn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill },
  badge: { position: 'absolute', top: -2, right: -4, minWidth: 20, height: 20, paddingHorizontal: 4, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.danger },
}));
