/**
 * spec notifications N2: my notices, newest first. Unread ones are bold with a dot; opening the page marks them all read
 * (they stay bold until the page is left). Tapping one opens its screen.
 */
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { notificationsApi, type Notice } from '@/api/notificationsApi';
import { AppText, Button, Group, LargeTitle, Screen } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, spacing } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { UNREAD_KEY } from '@/features/notifications/Bell';
import { safeUrl, since } from '@/features/notifications/logic';
import { goLanding } from '@/features/session/session';
import { activeMembership } from '@/stores/session';
import { goBackOr } from '@/features/shell/navHistory';

const PAGE = 30;

function open(url: string) {
  const u = safeUrl(url);
  if (u === '/' || u === '/waiting') return void goLanding().catch(() => undefined);
  router.push((u === '/calendar' && activeMembership()?.role === 'admin' ? '/admin/calendar' : u) as never);
}

export default function Notifications() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const q = useInfiniteQuery({
    queryKey: ['notifications'],
    queryFn: ({ pageParam }) => notificationsApi.list(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.items.length >= PAGE ? last.items[last.items.length - 1].createdAt : undefined),
    staleTime: 0,
    gcTime: 0,
  });
  // Opening the page marks everything read (once, after the first page has loaded with its bold rows).
  const marked = useRef(false);
  const unread = q.data?.pages[0]?.unread ?? 0;
  useEffect(() => {
    if (marked.current || !q.data || !unread) return;
    marked.current = true;
    void notificationsApi.read().then(() => qc.setQueryData(UNREAD_KEY, { unread: 0 }), () => undefined);
  }, [q.data, unread, qc]);
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  const when = (iso: string) => {
    const x = since(iso);
    return x.unit === 'now' ? t('notif.now') : t(`notif.${x.unit}`, { n: x.n });
  };
  return (
    <Screen back={t('common.back')} onBack={() => goBackOr(() => void goLanding().catch(() => undefined))} width="medium">
      <LargeTitle title={t('notif.title')} />
      {!q.data ? (
        <QueryState loading={q.isLoading} error={q.isError} err={q.error} onRetry={() => void q.refetch()} />
      ) : items.length === 0 ? (
        <AppText variant="callout" color={colors.textSecondary} align="center" style={s.empty}>{t('notif.empty')}</AppText>
      ) : (
        <>
          <Group>
            {items.map((n, i) => <Item key={n.id} n={n} when={when(n.createdAt)} last={i === items.length - 1} />)}
          </Group>
          {q.hasNextPage ? (
            <View style={s.more}>
              <Button kind="plain" label={t('notif.more')} disabled={q.isFetchingNextPage} onPress={() => void q.fetchNextPage()} />
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Item({ n, when, last }: { n: Notice; when: string; last: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${n.title}. ${n.body}. ${when}`} onPress={() => open(n.url)}
      style={({ pressed }) => [s.row, !last && s.line, pressed && { opacity: 0.7 }]}>
      <View style={[s.dot, !n.read && s.dotOn]} />
      <View style={s.flex}>
        <AppText variant="body" weight={n.read ? 'semibold' : 'bold'}>{n.title}</AppText>
        <AppText variant="callout" weight={n.read ? undefined : 'semibold'} color={n.read ? colors.textSecondary : colors.text}>{n.body}</AppText>
        <AppText variant="footnote" color={colors.textTertiary}>{when}</AppText>
      </View>
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  empty: { padding: spacing.xxl },
  more: { padding: spacing.lg, alignItems: 'center' },
  row: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, minHeight: 64 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 7 },
  dotOn: { backgroundColor: colors.accent },
  flex: { flex: 1, gap: 2 },
}));
