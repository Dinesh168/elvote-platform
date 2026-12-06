/**
 * Profile = who I am (spec profile-settings PR1), the same for admins and volunteers: own photo (change / view large),
 * own name biggest, "Role · party", assembly, details, then Settings, Sign out and Delete account.
 * `details`: extra rows for the role (volunteer: My booths). ProfileRow: the small "you" row at the top of Settings.
 */
import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { API_MODE } from '@/api/client';
import { AppText, Group, Icon, IconSquare, Row } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, radius, spacing } from '@/design/tokens';
import { fileUrl } from '@/features/session/customer';
import { useSignOut } from '@/features/session/useSignOut';
import { initialsOf } from '@/features/shell/identity';
import { useActiveMembership, useSession } from '@/stores/session';
import { ProfilePhoto } from './ProfilePhoto';

export const profileHref = (role?: string): Href => (role === 'admin' ? '/admin/profile' : '/me');
export const settingsHref = (role?: string): Href => (role === 'admin' ? '/admin/more' : '/settings');

export function ProfileView({ details }: { details?: ReactNode }) {
  const { t } = useTranslation();
  const m = useActiveMembership();
  const u = useSession((st) => st.me?.user);
  const signOut = useSignOut();
  const admin = m?.role === 'admin';
  const role = t(admin ? 'web.roleAdmin' : 'web.roleVolunteer');
  const ac = m ? t('admin.acTitle', { no: m.acNo, name: m.acName }) : '';
  return (
    <>
      <View style={s.head}>
        <ProfilePhoto editable />
        <AppText variant="title2" weight="bold" align="center">{u?.name || '—'}</AppText>
        <AppText variant="callout" color={colors.textSecondary} align="center">{[role, m?.partyName].filter(Boolean).join(' · ')}</AppText>
        {ac ? <AppText variant="callout" color={colors.textSecondary} align="center">{ac}</AppText> : null}
      </View>
      <Group>
        {u?.mobile ? <Row title={t('aprofile.mobile')} value={u.mobile} leading={<IconSquare name="call" bg={colors.success} />} /> : null}
        {u?.email ? <Row title={t('aprofile.email')} value={u.email} leading={<IconSquare name="mail" bg={colors.accent} />} /> : null}
        <Row title={t('aprofile.role')} value={role} leading={<IconSquare name="shield-checkmark" bg={colors.accent} />} />
        <Row title={t('aprofile.team')} value={m?.partyName ?? ''} leading={<IconSquare name="people" bg={colors.success} />} />
        <Row title={t('aprofile.ac')} value={ac} leading={<IconSquare name="location" bg={colors.warning} />} last />
      </Group>
      {details}
      <Group>
        <Row title={t('side.settings')} leading={<IconSquare name="settings" bg={colors.textSecondary} />} chevron onPress={() => router.push(settingsHref(m?.role))} last />
      </Group>
      {API_MODE === 'http' ? (
        <Group>
          <Row title={t('side.signOut')} titleColor={colors.danger} leading={<IconSquare name="log-out-outline" bg={colors.danger} />} onPress={signOut.ask} />
          <Row title={t('del.row')} titleColor={colors.danger} leading={<IconSquare name="trash" bg={colors.danger} />} chevron onPress={() => router.push('/delete-account')} last />
        </Group>
      ) : null}
      {signOut.dialog}
    </>
  );
}

/** Settings top row (ST1): own photo + own name → Profile. */
export function ProfileRow() {
  const { t } = useTranslation();
  const m = useActiveMembership();
  const u = useSession((st) => st.me?.user);
  const photo = fileUrl(u?.photoUrl);
  const name = u?.name || '—';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${t('pp.viewProfile')}`} onPress={() => router.push(profileHref(m?.role))}
      style={({ pressed }) => [s.row, pressed && { backgroundColor: colors.pressed }]} testID="profile-row">
      {photo ? <Image source={{ uri: photo }} style={s.avatar} /> : (
        <View style={[s.avatar, { backgroundColor: colors.accent }]}><AppText variant="headline" color={colors.textOnAccent}>{initialsOf(u?.name ?? '') || '?'}</AppText></View>
      )}
      <View style={s.flex}>
        <AppText variant="headline" numberOfLines={1}>{name}</AppText>
        <AppText variant="footnote" color={colors.textSecondary} numberOfLines={1}>{t('pp.viewProfile')}</AppText>
      </View>
      <Icon name="chevron-forward" size={20} color={colors.textTertiary} />
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  head: { alignItems: 'center', gap: 4, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginHorizontal: spacing.lg, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  flex: { flex: 1, minWidth: 0 },
}));
