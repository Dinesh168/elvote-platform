/**
 * ElVote and team branding (spec onboarding-branding OB4, OB7):
 * - BrandHeader: the ElVote mark + wordmark at the top of every sign-in / registration screen.
 * - ElVoteFooter: the wordmark and app version at the bottom of Profile / Settings.
 * (BrandCard removed: spec profile-settings PR1/ST1.)
 */
import Constants from 'expo-constants';
import { Image, StyleSheet, View } from 'react-native';
import { AppText } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, radius, spacing } from '@/design/tokens';

const WORDMARK = require('../../../assets/brand/logo-horizontal.png');

export function BrandHeader() {
  return (
    <View style={s.header} accessible accessibilityRole="header" accessibilityLabel="ElVote">
      {/* spec flow-fixes O1: the wordmark already carries the mark, so it is shown once. */}
      <Image source={WORDMARK} style={s.wordmark} resizeMode="contain" />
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
