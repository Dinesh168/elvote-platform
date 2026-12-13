/** Sign in with Apple exists only in the iPhone app (AppleButton.ios.tsx); web and Android render nothing. */
export type AppleButtonProps = { label: string; onPress: () => void; disabled?: boolean };

export function AppleButton(_: AppleButtonProps) {
  return null;
}
