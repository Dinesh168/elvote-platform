/**
 * ElVote and team branding (spec onboarding-branding OB4, OB7):
 * - BrandHeader: the ElVote mark + wordmark at the top of every sign-in / registration screen.
 * - BrandCard: the person first (admin: own name; volunteer: the team's candidate), party and assembly small (spec candidate-first).
 * - ElVoteFooter: the wordmark and app version at the bottom of Me / More.
 */
import Constants from 'expo-constants';
import { Image, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, radius, spacing } from '@/design/tokens';
import { fileUrl } from '@/features/session/customer';
import { useActiveMembership, useSession } from '@/stores/session';
import { identity, initialsOf } from './identity';

const WORDMARK = require('../../../assets/brand/logo-horizontal.png');

export function BrandHeader() {
  return (
    <View style={s.header} accessible accessibilityRole="header" accessibilityLabel="ElVote">
      {/* spec flow-fixes O1: the wordmark already carries the mark, so it is shown once. */}
      <Image source={WORDMARK} style={s.wordmark} resizeMode="contain" />
    </View>
  );
}

/**
 * Settings (admin) / Me (volunteer) card, spec candidate-first A1 / V1 / O3: the person first and biggest (admin: own
 * name; volunteer: the team's candidate), then party (· ballot number) and assembly small, each once. Volunteers keep
 * their own row (name, phone, role) below; admins don't (it would repeat the name). `roleLabel`: Volunteer / Admin.
 */
export function BrandCard({ roleLabel }: { roleLabel: string }) {
  const { t } = useTranslation();
  const m = useActiveMembership();
  const user = useSession((st) => st.me?.user);
  const tint = m?.look?.colour || colors.accent;
  const admin = m?.role === 'admin';
  const who = m ? identity(m.role, m, user?.name) : { title: 'ElVote', party: null, photo: null, initials: 'E' };
  const photo = fileUrl(who.photo);
  const logo = fileUrl(m?.look?.logoUrl);
  const ballot = m?.look?.ballotNo ? `${t('admin.ballot')} ${m.look.ballotNo}` : null;
  const partyLine = [admin ? roleLabel : null, who.party, ballot].filter(Boolean).join(' · ');
  return (
    <View style={s.card}>
      <View style={s.team} accessible accessibilityLabel={[who.title, partyLine, m ? t('admin.acTitle', { no: m.acNo, name: m.acName }) : null].filter(Boolean).join(', ')}>
        {photo ? (
          <Image source={{ uri: photo }} style={s.photo} />
        ) : !admin && !m?.look?.candidateName && logo ? (
          <Image source={{ uri: logo }} style={s.logo} />
        ) : (
          <View style={[s.photo, { backgroundColor: tint }]}><AppText variant="title2" weight="bold" color={colors.textOnAccent}>{who.initials}</AppText></View>
        )}
        <AppText variant="title2" weight="bold" align="center">{who.title}</AppText>
        {partyLine ? (
          <View style={s.partyRow}>
            {logo && (photo || admin || m?.look?.candidateName) ? <Image source={{ uri: logo }} style={s.partyLogo} /> : null}
            <AppText variant="callout" color={colors.textSecondary} align="center">{partyLine}</AppText>
          </View>
        ) : null}
        {m ? <AppText variant="callout" color={colors.textSecondary} align="center">{t('admin.acTitle', { no: m.acNo, name: m.acName })}</AppText> : null}
        {admin && user?.mobile ? <AppText variant="footnote" color={colors.textSecondary} align="center">{`+91 ${user.mobile}`}</AppText> : null}
      </View>
      {admin ? null : (
        <>
          <View style={s.sep} />
          <View style={s.person}>
            <View style={s.avatar}><AppText variant="headline" color={colors.accent}>{initialsOf(user?.name ?? '') || '?'}</AppText></View>
            <View style={s.flex}>
              <AppText variant="headline">{user?.name ?? ''}</AppText>
              <AppText variant="callout" color={colors.textSecondary}>{[user?.mobile ? `+91 ${user.mobile}` : null, roleLabel].filter(Boolean).join(' · ')}</AppText>
            </View>
          </View>
        </>
      )}
    </View>
  );
}

export function ElVoteFooter() {
  const version = Constants.expoConfig?.version ?? '';
  return (
    <View style={s.footer}>
      <Image source={WORDMARK} style={s.footMark} resizeMode="contain" accessibilityLabel="ElVote" />
      <AppText variant="caption" color={colors.textSecondary}>{`Version ${version} · Powered by ElVote`}</AppText>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  header: { alignItems: 'center', gap: spacing.md, paddingTop: spacing.lg, paddingBottom: spacing.sm },
  wordmark: { width: 168, height: 34 },
  card: { marginHorizontal: spacing.lg, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, gap: spacing.md },
  team: { alignItems: 'center', gap: spacing.xs },
  logo: { width: 64, height: 64, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  photo: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: spacing.xs },
  partyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap' },
  partyLogo: { width: 20, height: 20, borderRadius: 4 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accentTint, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  footer: { alignItems: 'center', gap: 6, paddingVertical: spacing.lg },
  footMark: { width: 84, height: 16 },
}));
