/**
 * Top of every main tab on phones (spec usability-r2 H1, easy-redesign O1/V5, profile-settings H1–H5): a clearly visible
 * ☰ button, the person (spec candidate-first: admin's own name / the team's candidate, photo; party small underneath)
 * — admins: opens Profile; volunteers: opens the view-only leader card (spec leader-photo LP6; own Profile when the team has
 * no candidate) — and the 🔔 bell. No speaker and no language pill (language is in Settings). `trailing`: the sync
 * pill, shown only while work is waiting, or a page button.
 */
import { router, usePathname } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, Icon } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, spacing } from '@/design/tokens';
import { fileUrl, useFeature } from '@/features/session/customer';
import { LeaderCardModal } from '@/features/profile/LeaderCard';
import { profileHref } from '@/features/profile/ProfileView';
import { useActiveMembership, useSession } from '@/stores/session';
import { Bell } from '@/features/notifications/Bell';
import { SideMenu } from './SideMenu';
import { identity } from './identity';

// `say` is accepted and ignored (spoken help removed, spec profile-settings H2) so callers need no change.
export function TeamBar({ trailing }: { trailing?: ReactNode; say?: string }) {
  const m = useActiveMembership();
  const user = useSession((st) => st.me?.user);
  const who = m ? identity(m.role, m, user?.name) : { title: 'ElVote', party: null, photo: null, initials: 'E' };
  const name = who.title;
  const photo = fileUrl(who.photo);
  const logo = photo ?? fileUrl(m?.look?.logoUrl);
  const tint = m?.look?.colour || colors.accent;
  const { t } = useTranslation();
  const bellOn = useFeature('bell');
  const [menu, setMenu] = useState(false);
  const [leader, setLeader] = useState(false);
  const path = usePathname();
  const target = String(profileHref(m?.role));
  const leaderCard = m?.role !== 'admin' && !!m?.look?.candidateName?.trim();
  const openProfile = () => {
    if (leaderCard) return setLeader(true);
    if (m && path !== target) router.push(profileHref(m.role));
  };
  return (
    <View style={s.bar}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('side.open')} onPress={() => setMenu(true)} hitSlop={4} style={({ pressed }) => [s.menu, pressed && { opacity: 0.7 }]}>
        <Icon name="menu" size={26} color={colors.text} />
      </Pressable>
      <SideMenu open={menu} onClose={() => setMenu(false)} />
      <LeaderCardModal visible={leader} onClose={() => setLeader(false)} />
      <Pressable style={({ pressed }) => [s.team, pressed && { opacity: 0.7 }]} onPress={openProfile} testID="header-person"
        accessibilityRole="button" accessibilityLabel={[name, who.party, t(leaderCard ? 'pp.openLeader' : 'pp.openProfile')].filter(Boolean).join(', ')}>
        {logo ? (
          <Image source={{ uri: logo }} style={[s.logo, photo ? null : s.logoSquare]} />
        ) : (
          <View style={[s.logo, { backgroundColor: tint }]}>
            <AppText variant="footnote" weight="bold" color={colors.textOnAccent}>{who.initials}</AppText>
          </View>
        )}
        <View style={s.name}>
          <AppText variant="headline" weight="bold" numberOfLines={1}>{name}</AppText>
          {who.party ? <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>{who.party}</AppText> : null}
        </View>
      </Pressable>
      <View style={s.right}>
        {bellOn ? <Bell /> : null}
        {trailing}
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  bar: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.md, paddingRight: spacing.md, gap: spacing.sm },
  menu: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill },
  team: { flex: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  logo: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logoSquare: { borderRadius: 9 },
  name: { flex: 1, minWidth: 0 },
  right: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
}));
