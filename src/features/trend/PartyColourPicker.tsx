/** Party colour picker (spec booth-issues-events-colours A7): real party colours + more swatches + type any #RRGGBB. */
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, Field, Icon } from '@/design/components';
import { themed } from '@/design/theme';
import { brandSwatches, colors, partyPalette, spacing } from '@/design/tokens';
import { isLight, REAL_PARTY_COLOURS } from './partyColours';

export const validHex = (x: string) => /^#[0-9A-F]{6}$/i.test(x.trim());
const INK_DARK = partyPalette.inkDark;
const INK_LIGHT = partyPalette.inkLight;

export function PartyColourPicker({ value, onChange, taken = [] }: { value: string; onChange: (c: string) => void; taken?: string[] }) {
  const { t } = useTranslation();
  const swatches: { colour: string; label: string }[] = [
    ...REAL_PARTY_COLOURS.map((x) => ({ colour: x.colour, label: x.code })),
    ...brandSwatches.map((c) => ({ colour: c, label: '' })),
  ];
  const cur = value.toUpperCase();
  return (
    <View style={s.wrap}>
      <AppText variant="footnote" color={colors.textSecondary}>{t('pcol.pick')}</AppText>
      <View style={s.row}>
        {swatches.map((x) => {
          const on = cur === x.colour.toUpperCase();
          const used = taken.includes(x.colour.toUpperCase()) && !on;
          const ink = isLight(x.colour) ? INK_DARK : INK_LIGHT;
          return (
            <Pressable key={x.colour} accessibilityRole="radio" accessibilityState={{ selected: on, disabled: used }} disabled={used}
              accessibilityLabel={`${x.label || x.colour}${used ? `, ${t('pcol.used')}` : ''}`} onPress={() => onChange(x.colour)}
              style={[s.sw, { backgroundColor: x.colour, opacity: used ? 0.25 : 1 }, isLight(x.colour) && s.outline, on && s.on]}>
              {on ? <Icon name="checkmark" size={20} color={ink} /> : x.label ? <AppText variant="caption" weight="bold" color={ink}>{x.label}</AppText> : null}
            </Pressable>
          );
        })}
      </View>
      <Field label={t('pcol.hex')} value={value} autoCapitalize="characters" maxLength={7} placeholder={REAL_PARTY_COLOURS[0].colour}
        onChangeText={(x) => onChange(x === '' || x.startsWith('#') ? x : `#${x}`)} error={value && !validHex(value) ? t('pcol.bad') : null} />
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  sw: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  outline: { borderWidth: 1, borderColor: colors.separator },
  on: { borderWidth: 3, borderColor: colors.text },
}));
