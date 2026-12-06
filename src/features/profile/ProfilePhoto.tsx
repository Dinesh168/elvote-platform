/**
 * The person's circle on Profile: initials in the accent colour. (Owner 2026-12-06: no separate personal profile
 * photo; the team's one leader photo is planned instead — personal-photo upload removed.)
 */
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/design/components';
import { themed } from '@/design/theme';
import { colors } from '@/design/tokens';
import { initialsOf } from '@/features/shell/identity';
import { useSession } from '@/stores/session';

export function ProfilePhoto({ size = 112 }: { size?: number }) {
  const { t } = useTranslation();
  const name = useSession((st) => st.me?.user.name) ?? '';
  return (
    <View testID="profile-photo" accessible accessibilityRole="image" accessibilityLabel={t('pp.noPhoto')}
      style={[s.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.accent }]}>
      <AppText variant="title2" weight="bold" color={colors.textOnAccent}>{initialsOf(name) || '?'}</AppText>
    </View>
  );
}

const s = themed(() => StyleSheet.create({ circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' } }));
