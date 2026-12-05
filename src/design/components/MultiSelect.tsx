/**
 * A drop-down that picks several options with checkboxes (spec message-volunteers W2): search, "Select all" (of what is
 * shown), a tick box per row, and "Done · N chosen". The box shows the chosen names ("Ropar, Morinda +1").
 */
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { searchList } from '@/lib/search';
import { colors, fonts, radius, spacing } from '../tokens';
import { AppText } from './AppText';
import { Button } from './Button';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

export interface MultiOption { value: string; label: string; subtitle?: string; tag?: string; num?: number }

const box = (state: 'none' | 'some' | 'all') => (state === 'all' ? 'checkbox' : state === 'some' ? 'remove-circle' : 'square-outline');

export function MultiSelect({ label, options, values, onChange, placeholder, doneLabel, allLabel, moreLabel }: {
  label: string; options: MultiOption[]; values: string[]; onChange: (v: string[]) => void; placeholder: string;
  doneLabel: (n: number) => string; allLabel: string; moreLabel: (n: number) => string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const chosen = new Set(values);
  const names = options.filter((o) => chosen.has(o.value)).map((o) => o.label);
  const text = names.length ? `${names.slice(0, 2).join(', ')}${names.length > 2 ? ` ${moreLabel(names.length - 2)}` : ''}` : placeholder;
  const shown = searchList(options, q, (o) => [o.label, o.subtitle], (o) => (o.num != null ? [o.num] : [])).items;
  const shownIds = shown.map((o) => o.value);
  const k = shownIds.filter((id) => chosen.has(id)).length;
  const allState = k === 0 ? 'none' : k === shownIds.length ? 'all' : 'some';
  const toggle = (id: string) => onChange(chosen.has(id) ? values.filter((x) => x !== id) : [...values, id]);
  const toggleShown = () => {
    if (allState === 'all') onChange(values.filter((x) => !shownIds.includes(x)));
    else onChange([...new Set([...values, ...shownIds])]);
  };
  const close = () => { setOpen(false); setQ(''); };
  return (
    <View style={s.wrap}>
      <AppText variant="footnote" color={colors.textSecondary} style={s.label}>{label}</AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${text}`} onPress={() => setOpen(true)} style={s.box}>
        <AppText variant="body" color={names.length ? colors.text : colors.textTertiary} style={s.flex} numberOfLines={1}>{text}</AppText>
        {names.length ? <View style={s.count}><AppText variant="caption" weight="bold" color={colors.textOnAccent}>{String(names.length)}</AppText></View> : null}
        <Icon name="chevron-down" size={20} color={colors.textSecondary} />
      </Pressable>
      <Sheet visible={open} title={label} onClose={close} scroll={false}>
        {options.length > 8 ? (
          <View style={s.search}>
            <Icon name="search" size={18} color={colors.textSecondary} />
            <TextInput accessibilityLabel={t('common.search')} placeholder={t('common.search')} placeholderTextColor={colors.textTertiary}
              value={q} onChangeText={setQ} style={s.input} autoCorrect={false} />
          </View>
        ) : null}
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: allState === 'all' ? true : allState === 'some' ? 'mixed' : false }}
          accessibilityLabel={allLabel} onPress={toggleShown} disabled={!shownIds.length} style={[s.row, s.allRow]}>
          <Icon name={box(allState)} size={26} color={allState === 'none' ? colors.chevron : colors.accent} />
          <AppText variant="body" weight="semibold" style={s.flex}>{allLabel}</AppText>
        </Pressable>
        <ScrollView style={s.list} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
          {shown.map((o) => {
            const on = chosen.has(o.value);
            return (
              <Pressable key={o.value} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                accessibilityLabel={[o.label, o.subtitle, o.tag].filter(Boolean).join(', ')} onPress={() => toggle(o.value)}
                style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
                <Icon name={box(on ? 'all' : 'none')} size={26} color={on ? colors.accent : colors.chevron} />
                <View style={s.flex}>
                  <AppText variant="body">{o.label}</AppText>
                  {o.subtitle ? <AppText variant="footnote" color={colors.textSecondary}>{o.subtitle}</AppText> : null}
                </View>
                {o.tag ? <View style={s.tag}><AppText variant="caption" weight="semibold" color={colors.warning}>{o.tag}</AppText></View> : null}
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={s.foot}>
          <Button block label={doneLabel(values.length)} onPress={close} />
        </View>
      </Sheet>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 6 },
  label: { paddingHorizontal: 4 },
  box: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 50, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.separator },
  flex: { flex: 1 },
  count: { minWidth: 24, height: 24, paddingHorizontal: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginHorizontal: spacing.md, marginTop: spacing.md, paddingHorizontal: spacing.md, minHeight: 44, borderRadius: radius.md, backgroundColor: colors.fill },
  input: { flex: 1, fontSize: 17, fontFamily: fonts.regular, color: colors.text, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
  allRow: { marginTop: spacing.sm },
  list: { maxHeight: 380 },
  tag: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.full, backgroundColor: colors.fill },
  foot: { padding: spacing.md },
});
