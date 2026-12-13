/** Android has no Sign in with Apple (spec apple-sign-in ASD4): nothing here. iPhone: AppleButton.ios.tsx; website: AppleButton.web.tsx. */
export type AppleButtonProps = { label: string; onPress: () => void; disabled?: boolean };

export function AppleButton(_: AppleButtonProps) {
  return null;
}
