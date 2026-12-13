import * as AppleAuthentication from 'expo-apple-authentication';
import { StyleSheet, View } from 'react-native';
import { radius, touch } from '@/design/tokens';
import type { AppleButtonProps } from './AppleButton';

/**
 * Apple's own "Sign in with Apple" button (spec apple-sign-in O1; Apple HIG requires Apple's button style).
 * iOS draws its text in the phone's language; the accessibility label follows the app language (O5).
 */
export function AppleButton({ label, onPress, disabled }: AppleButtonProps) {
  return (
    <View style={disabled ? s.off : undefined} pointerEvents={disabled ? 'none' : 'auto'} accessibilityState={{ disabled: !!disabled }}>
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
        buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
        cornerRadius={radius.lg}
        style={s.btn}
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
      />
    </View>
  );
}

const s = StyleSheet.create({
  btn: { alignSelf: 'stretch', height: touch.primary },
  off: { opacity: 0.5 },
});
