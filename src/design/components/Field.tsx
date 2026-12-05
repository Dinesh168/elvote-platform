import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { colors, fonts, radius, spacing } from '../tokens';
import { AppText } from './AppText';
import { doneProps } from './DoneBar';
import { Icon } from './Icon';

/** Labelled text field (iOS grouped style). Shows an error line under the box. */
/** `reveal` (spec show-password P1): with secureTextEntry, an eye button shows / hides the text; labels are for screen readers. */
export function Field({ label, error, hint, prefix, style, reveal, ...rest }: TextInputProps & { label: string; error?: string | null; hint?: string; prefix?: string; reveal?: { show: string; hide: string } }) {
  const [shown, setShown] = useState(false);
  const canReveal = !!reveal && !!rest.secureTextEntry;
  return (
    <View style={s.wrap}>
      <AppText variant="footnote" color={colors.textSecondary} style={s.label}>{label}</AppText>
      <View style={[s.box, error ? s.bad : null]}>
        {prefix ? <AppText variant="body" color={colors.textSecondary}>{prefix}</AppText> : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textTertiary}
          style={[s.input, style]}
          {...doneProps(rest.keyboardType)}
          {...rest}
          secureTextEntry={rest.secureTextEntry && !shown}
        />
        {canReveal ? (
          <Pressable accessibilityRole="button" accessibilityLabel={shown ? reveal.hide : reveal.show} hitSlop={8} onPress={() => setShown((x) => !x)}
            style={({ pressed }) => [s.eye, pressed && { opacity: 0.6 }]}>
            <Icon name={shown ? 'eye-off-outline' : 'eye-outline'} size={24} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      {error ? <AppText variant="footnote" color={colors.danger}>{error}</AppText> : hint ? <AppText variant="footnote" color={colors.textSecondary}>{hint}</AppText> : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 6 },
  label: { paddingHorizontal: 4 },
  box: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 50, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.separator },
  bad: { borderColor: colors.danger },
  eye: { width: 44, height: 44, marginRight: -spacing.sm, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, fontSize: 17, fontFamily: fonts.regular, color: colors.text, paddingVertical: 10 },
});
