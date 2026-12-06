/**
 * Side menu (owner decision: tabs + side menu; spec map-trend). Opened from the ☰ button in the top bar of every main
 * page. Every page of the role in one list, each with an icon and a word, grouped by what the person wants to do.
 * Admin and volunteer see only their own pages.
 */
import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText, Icon } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, radius, spacing } from '@/design/tokens';
import { useActiveMembership, useSession } from '@/stores/session';
import { useSignOut } from '@/features/session/useSignOut';
import { adminApi } from '@/api/adminApi';
import { needsCount } from '@/features/easy/logic';
import { itemOn, sections, type Item } from './menu';
import { fileUrl } from '@/features/session/customer';
import { profileHref } from '@/features/profile/ProfileView';
import { initialsOf } from './identity';

export function SideMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const m = useActiveMembership();
  const name = useSession((s) => s.me?.user.name) ?? '';
  const photo = fileUrl(useSession((s) => s.me?.user.photoUrl));
  const signOut = useSignOut();
  // spec nav-places P2: Blocks / Areas only when the team's booth data has them (same cache as the Dashboard).
  const mid = m?.id ?? '';
  const bq = useQuery({ queryKey: ['bstats', mid, '', '', ''], queryFn: () => adminApi.boothStats(mid, {}), enabled: open && m?.role === 'admin' && !!mid, staleTime: 5 * 60_000 });
  const has = { block: !!bq.data?.booths.some((b) => b.block), area: !!bq.data?.booths.some((b) => b.area) };
  const dq = useQuery({ queryKey: ['dash', mid, '', 0], queryFn: () => adminApi.dashboard(mid, {}), enabled: open && m?.role === 'admin' && !!mid, staleTime: 5 * 60_000 });
  const needs = needsCount(bq.data?.booths ?? [], dq.data?.quiet?.length ?? 0).total;
  if (!m) return null;
  const on = (i: Item) => itemOn(i, m.features, has); // spec feature-switches F2
  const go = (href: Href) => { onClose(); router.push(href); };
  return (
    <>
    <Modal transparent animationType="fade" visible={open} onRequestClose={onClose}>
      <View style={s.wrap}>
        <View style={[s.panel, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.md }]} accessibilityViewIsModal>
          <View style={s.head}>
            {/* spec profile-settings NV1: own photo + name opens Profile (admins and volunteers). */}
            <Pressable style={[s.flex, s.who]} accessibilityRole="button" accessibilityLabel={`${t('pp.title')}, ${name}`} onPress={() => go(profileHref(m.role))} testID="menu-profile">
              {photo ? <Image source={{ uri: photo }} style={s.avatar} /> : (
                <View style={[s.avatar, { backgroundColor: colors.accent }]}><AppText variant="headline" color={colors.textOnAccent}>{initialsOf(name) || '?'}</AppText></View>
              )}
              <View style={s.flex}>
                <AppText variant="headline" numberOfLines={1}>{name}</AppText>
                <AppText variant="footnote" color={colors.textSecondary} numberOfLines={1}>
                  {`${t(m.role === 'admin' ? 'web.roleAdmin' : 'side.volunteer')} · ${m.partyName}`}
                </AppText>
                <AppText variant="footnote" weight="semibold" color={colors.accent}>{`${t('pp.viewProfile')} ›`}</AppText>
              </View>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('side.close')} onPress={onClose} hitSlop={10} style={s.close}>
              <Icon name="close" size={24} color={colors.textSecondary} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={s.list}>
            {sections(m.role, t).map((sec) => {
              const items = sec.items.filter((i) => on(i));
              if (!items.length) return null;
              return (
                <View key={sec.title} style={s.section}>
                  <AppText variant="caption" weight="semibold" color={colors.textSecondary} style={s.secTitle}>{sec.title.toLocaleUpperCase()}</AppText>
                  {items.map((i) => (
                    <Pressable key={String(i.href)} accessibilityRole="button" accessibilityLabel={i.href === '/admin/needs' && needs ? `${i.label}, ${needs}` : i.label} onPress={() => go(i.href)}
                      style={({ pressed }) => [s.item, pressed && { backgroundColor: colors.pressed }]}>
                      <View style={[s.icon, { backgroundColor: i.color }]}><Icon name={i.icon} size={18} color={colors.textOnAccent} /></View>
                      <AppText variant="body" style={s.flex} numberOfLines={1}>{i.label}</AppText>
                      {i.href === '/admin/needs' && needs ? <View style={s.badge}><AppText variant="footnote" weight="bold" color={colors.textOnAccent}>{String(needs)}</AppText></View> : null}
                    </Pressable>
                  ))}
                </View>
              );
            })}
            {m.role === 'admin' ? (
              <View style={s.section}>
                <Pressable accessibilityRole="button" accessibilityLabel={t('side.signOut')} onPress={() => { onClose(); signOut.ask(); }}
                  style={({ pressed }) => [s.item, pressed && { backgroundColor: colors.pressed }]}>
                  <View style={[s.icon, { backgroundColor: colors.danger }]}><Icon name="log-out-outline" size={18} color={colors.textOnAccent} /></View>
                  <AppText variant="body" color={colors.danger} style={s.flex}>{t('side.signOut')}</AppText>
                </Pressable>
              </View>
            ) : null}
          </ScrollView>
        </View>
        <Pressable style={s.flex} accessibilityRole="button" accessibilityLabel={t('side.close')} onPress={onClose} />
      </View>
    </Modal>
    {signOut.dialog}
    </>
  );
}

const s = themed(() => StyleSheet.create({
  badge: { minWidth: 26, height: 26, paddingHorizontal: 6, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.danger },
  wrap: { flex: 1, flexDirection: 'row', backgroundColor: colors.scrim },
  panel: { width: '82%', maxWidth: 340, backgroundColor: colors.bg, borderTopRightRadius: radius.lg, borderBottomRightRadius: radius.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  flex: { flex: 1 },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
  section: { marginTop: spacing.md, backgroundColor: colors.surface, borderRadius: radius.lg, paddingVertical: spacing.xs },
  secTitle: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48, paddingHorizontal: spacing.md, borderRadius: radius.md },
  icon: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
}));
