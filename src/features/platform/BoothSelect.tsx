/**
 * Booth picker (spec super-admin-booths SB1, SB2, SB5, SB6; admin-booths AB3, AB7, AB9, AB12). Super-admin pages load the
 * assembly's booths from the platform list; the admin's sheet passes its own `source`.
 * - BoothSelect: a box with the chosen booths; tap → opens in place (works inside sheets): search (number, booth, village),
 *   All / Selected, "Select all shown", one checkbox row per booth of the assembly, "also: <names>" for shared booths.
 * - BoothEditor: BoothSelect + "Add: … · Remove: …" + unsent-changes warning + Save (current list → new list).
 */
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { platformApi } from '@/api/adminApi';
import { AppText, Button, Icon } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, fonts, radius, spacing } from '@/design/tokens';
import { searchList } from '@/lib/search';
import { boothChanges, crowded, tasksLost } from './boothPick';

type Box = 'none' | 'some' | 'all';
/** One booth in the list. */
export interface PickBooth { no: number; name: string; locality?: string | null; area?: string | null }
/** Where the booth list comes from (default: the super-admin's platform list for state + assembly). */
export interface BoothSource { key: readonly unknown[]; load: () => Promise<PickBooth[]> }
const platformSource = (state: string, acNo: number): BoothSource => ({
  key: ['adminBooths', state, acNo], load: async () => (await platformApi.booths(state, acNo)).items,
});
const boxIcon = (st: Box) => (st === 'all' ? 'checkbox' : st === 'some' ? 'remove-circle' : 'square-outline');

export function BoothSelect({ state = '', acNo = 0, source, value, onChange, others, label, testID = 'booth-select' }: {
  state?: string; acNo?: number; source?: BoothSource; value: number[]; onChange: (v: number[]) => void; others?: Map<number, string[]>; label?: string; testID?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [only, setOnly] = useState(false);
  const src = source ?? platformSource(state, acNo);
  const list = useQuery({ queryKey: src.key, queryFn: src.load, enabled: open, staleTime: 5 * 60_000 });
  const booths = list.data ?? [];
  const chosen = new Set(value);
  const pool = only ? booths.filter((b) => chosen.has(b.no)) : booths;
  const shown = searchList(pool, q, (b) => [b.name, b.locality, b.area], (b) => [b.no]).items;
  const shownNos = shown.map((b) => b.no);
  const k = shownNos.filter((n) => chosen.has(n)).length;
  const allState: Box = k === 0 ? 'none' : k === shownNos.length ? 'all' : 'some';
  const sorted = (x: number[]) => [...new Set(x)].sort((a, b) => a - b);
  const toggle = (no: number) => onChange(chosen.has(no) ? value.filter((x) => x !== no) : sorted([...value, no]));
  const toggleShown = () => onChange(allState === 'all' ? value.filter((x) => !shownNos.includes(x)) : sorted([...value, ...shownNos]));
  const summary = value.length ? `${sorted(value).join(', ')}` : t('sab.placeholder');

  return (
    <View style={s.wrap}>
      <AppText variant="footnote" color={colors.textSecondary} style={s.label}>{label ?? t('sab.label')}</AppText>
      <Pressable testID={`${testID}-box`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${label ?? t('sab.label')}, ${summary}`}
        onPress={() => setOpen((o) => !o)} style={[s.box, open && s.boxOpen]}>
        <AppText variant="body" color={value.length ? colors.text : colors.textTertiary} style={s.flex} numberOfLines={2}>{summary}</AppText>
        {value.length ? <View style={s.count}><AppText variant="caption" weight="bold" color={colors.textOnAccent}>{String(value.length)}</AppText></View> : null}
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
      </Pressable>
      {open ? (
        <View style={s.panel}>
          <View style={s.search}>
            <Icon name="search" size={18} color={colors.textSecondary} />
            <TextInput accessibilityLabel={t('sab.search')} placeholder={t('sab.search')} placeholderTextColor={colors.textTertiary}
              value={q} onChangeText={setQ} style={s.input} autoCorrect={false} />
          </View>
          <View style={s.filters}>
            {([false, true] as const).map((sel) => (
              <Pressable key={String(sel)} testID={sel ? 'booth-filter-selected' : 'booth-filter-all'} accessibilityRole="button" accessibilityState={{ selected: only === sel }}
                onPress={() => setOnly(sel)} style={[s.filter, only === sel && s.filterOn]}>
                <AppText variant="callout" weight="semibold" color={only === sel ? colors.textOnAccent : colors.text}>
                  {sel ? t('sab.selected', { count: value.length }) : t('sab.all', { count: booths.length })}
                </AppText>
              </Pressable>
            ))}
          </View>
          {list.isLoading ? <AppText variant="callout" color={colors.textSecondary} style={s.note}>{t('sab.loading')}</AppText> : null}
          {list.isError ? <AppText variant="callout" color={colors.danger} style={s.note}>{(list.error as Error).message}</AppText> : null}
          {!list.isLoading && !list.isError ? (
            <>
              <Pressable testID="booth-select-all" accessibilityRole="checkbox" accessibilityState={{ checked: allState === 'all' ? true : allState === 'some' ? 'mixed' : false }}
                accessibilityLabel={t('sab.selectAll')} disabled={!shownNos.length} onPress={toggleShown} style={[s.row, s.allRow]}>
                <Icon name={boxIcon(allState)} size={26} color={allState === 'none' ? colors.chevron : colors.accent} />
                <AppText variant="body" weight="semibold" style={s.flex}>{t('sab.selectAll')}</AppText>
              </Pressable>
              {shown.length === 0 ? <AppText variant="callout" color={colors.textSecondary} style={s.note}>{t('sab.none')}</AppText> : null}
              <ScrollView style={s.list} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                {shown.map((b) => {
                  const on = chosen.has(b.no);
                  const also = others?.get(b.no);
                  const sub = [b.locality, b.area].filter(Boolean).join(' · ');
                  return (
                    <Pressable key={b.no} testID={`booth-row-${b.no}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                      accessibilityLabel={[`${b.no} ${b.name}`, sub, also?.length ? t('sab.also', { names: also.join(', ') }) : null].filter(Boolean).join(', ')}
                      onPress={() => toggle(b.no)} style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
                      <Icon name={boxIcon(on ? 'all' : 'none')} size={26} color={on ? colors.accent : colors.chevron} />
                      <View style={s.flex}>
                        <AppText variant="body">{`${b.no} · ${b.name}`}</AppText>
                        {sub ? <AppText variant="footnote" color={colors.textSecondary}>{sub}</AppText> : null}
                        {also?.length ? <AppText variant="footnote" color={colors.warning}>{t('sab.also', { names: also.join(', ') })}</AppText> : null}
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          ) : null}
          <Button kind="tinted" label={t('sab.done', { count: value.length })} onPress={() => { setOpen(false); setQ(''); }} />
        </View>
      ) : null}
    </View>
  );
}

/** “2 h ago” for the last sync (uses the existing pd.ago texts). */
function useAgo() {
  const { t } = useTranslation();
  return (iso: string | null | undefined) => {
    if (!iso) return t('sab.never');
    const m = Math.round((Date.now() - Date.parse(iso)) / 60_000);
    if (m < 1) return t('pd.ago.now');
    if (m < 60) return t('pd.ago.min', { n: m });
    return t('pd.ago.h', { n: Math.round(m / 60) });
  };
}

export function BoothEditor({ state, acNo, source, name, current, others, unsent, lastSyncAt, tasks, blocked = false, onSave }: {
  state?: string; acNo?: number; source?: BoothSource; name: string; current: number[]; others?: Map<number, string[]>; unsent?: number | null; lastSyncAt?: string | null;
  /** spec admin-booths AB12: open tasks with their booths (null = whole assembly). */
  tasks?: { name: string; parts: number[] | null }[];
  /** e.g. the Users page's reason is missing: Save stays disabled. */
  blocked?: boolean; onSave: (booths: number[]) => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const ago = useAgo();
  const [value, setValue] = useState<number[]>(current);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ch = boothChanges(current, value);
  const changed = ch.add.length + ch.remove.length > 0;
  const warn = ch.remove.length > 0 && (unsent ?? 0) > 0;
  const busyBooths = crowded(ch.add, others); // AB9
  const lost = tasksLost(tasks ?? [], current, value); // AB12
  const parts = [ch.add.length ? t('sab.add', { list: ch.add.join(', ') }) : null, ch.remove.length ? t('sab.remove', { list: ch.remove.join(', ') }) : null].filter(Boolean);
  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      await onSave(value);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={s.editor}>
      <BoothSelect state={state} acNo={acNo} source={source} value={value} onChange={setValue} others={others} />
      <AppText testID="booth-summary" variant="callout" weight="semibold" color={changed ? colors.text : colors.textSecondary}>
        {changed ? parts.join(' · ') : t('sab.noChange')}
      </AppText>
      {busyBooths.length ? (
        <AppText testID="booth-crowded" variant="callout" color={colors.warning}>
          {busyBooths.map((x) => t('ab.crowded', { no: x.no, n: x.n })).join(' · ')}
        </AppText>
      ) : null}
      {lost.length ? (
        <AppText testID="booth-tasks-lost" variant="callout" color={colors.warning}>
          {t('ab.tasksLost', { count: lost.length, name, list: lost.map((x) => x.name).join(', ') })}
        </AppText>
      ) : null}
      {warn ? (
        <AppText testID="booth-unsent-warning" variant="callout" color={colors.danger}>
          {t('sab.unsentWarn', { name, count: unsent ?? 0, time: ago(lastSyncAt), booths: ch.remove.join(', ') })}
        </AppText>
      ) : null}
      {!value.length ? <AppText variant="footnote" color={colors.danger}>{t('sab.atLeastOne')}</AppText> : null}
      {err ? <AppText variant="footnote" color={colors.danger}>{err}</AppText> : null}
      <Button kind={warn ? 'danger' : 'filled'} label={warn ? t('sab.removeAnyway') : t('sab.save')} disabled={!changed || !value.length || blocked || busy} onPress={() => void save()} />
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  wrap: { gap: 6 },
  editor: { gap: spacing.sm },
  label: { paddingHorizontal: 4 },
  flex: { flex: 1 },
  box: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 50, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.separator },
  boxOpen: { borderColor: colors.accent },
  count: { minWidth: 24, height: 24, paddingHorizontal: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  panel: { gap: spacing.sm, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.separator, backgroundColor: colors.surface },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, minHeight: 44, borderRadius: radius.md, backgroundColor: colors.fill },
  input: { flex: 1, fontSize: 17, fontFamily: fonts.regular, color: colors.text, paddingVertical: 8 },
  filters: { flexDirection: 'row', gap: spacing.sm },
  filter: { minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill },
  filterOn: { backgroundColor: colors.accent },
  note: { padding: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
  allRow: { borderBottomWidth: StyleSheet.hairlineWidth },
  list: { maxHeight: 360 },
}));
