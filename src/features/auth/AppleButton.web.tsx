import { Pressable, StyleSheet } from 'react-native';
import { AppText, Icon } from '@/design/components';
import { appleColors, radius, spacing, touch } from '@/design/tokens';
import type { AppleButtonProps } from './AppleButton';

/**
 * Website "Sign in with Apple" button (spec apple-sign-in O6), drawn in Apple's style: black, white Apple logo + text.
 * The text follows the app's language (unlike the iPhone's native button, which follows the phone's).
 */
export function AppleButton({ label, onPress, disabled }: AppleButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.btn, (pressed || disabled) && s.dim]}
    >
      <Icon name="logo-apple" size={20} color={appleColors.text} />
      <AppText variant="body" weight="semibold" color={appleColors.text}>{label}</AppText>
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: {
    alignSelf: 'stretch', minHeight: touch.primary, borderRadius: radius.lg, backgroundColor: appleColors.button,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg,
  },
  dim: { opacity: 0.6 },
});
