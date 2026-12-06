/**
 * spec schedule-date-remind S1: a date field that opens a month calendar (Monday first, India days). Days before `min`
 * or after `max` are greyed out and cannot be picked; today is circled; ‹ › move between months.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, Icon, Sheet } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, radius, spacing } from '@/design/tokens';
import { canPick, monthGrid } from './logic';

const locale = (lang: string) => (lang === 'hi' ? 'hi-IN' : lang === 'pa' ? 'pa-IN' : 'en-IN');
const fmt = (day: string, lang: string, o: Intl.DateTimeFormatOptions) =>
  new Date(`${day}T00:00:00.000Z`).toLocaleDateString(locale(lang), { timeZone: 'UTC', ...o });

/** Owner 2026-12-06: every date in the app is picked here (never typed). `value` may be '' for an optional date. */
export function DateField({ label, value, onChange, min, max, today, placeholder, onClear }: {
  label: string; value: string; onChange: (day: string) => void; min: string; max: string; today: string;
  /** Shown when no date is set (optional dates). */ placeholder?: string;
  /** Optional dates: a Clear button in the calendar. */ onClear?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const start = value || (today >= min && today <= max ? today : min);
  const [ym, setYm] = useState(() => ({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 }));
  const grid = monthGrid(ym.y, ym.m);
  const move = (n: number) => setYm((x) => { const d = new Date(Date.UTC(x.y, x.m + n, 1)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; });
  const cur = `${ym.y}-${String(ym.m + 1).padStart(2, '0')}`;
  const prevOk = cur > min.slice(0, 7);
  const nextOk = cur < max.slice(0, 7);
  // « » jump a whole year (long ranges, e.g. a task over several years)
  const yPrevOk = `${ym.y - 1}-${String(ym.m + 1).padStart(2, '0')}` >= min.slice(0, 7);
  const yNextOk = `${ym.y + 1}-${String(ym.m + 1).padStart(2, '0')}` <= max.slice(0, 7);
  const monthName = new Date(Date.UTC(ym.y, ym.m, 1)).toLocaleDateString(locale(i18n.language), { timeZone: 'UTC', month: 'long', year: 'numeric' });
  const weekdays = grid.slice(0, 7).map((g) => fmt(g.key, i18n.language, { weekday: 'narrow' }));
  const text = value ? fmt(value, i18n.language, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : placeholder ?? t('events.pickDate');
  const show = () => { setYm({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 }); setOpen(true); };
  return (
    <View style={s.wrap}>
      <AppText variant="footnote" color={colors.textSecondary} style={s.label}>{label}</AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${text}`} onPress={show} style={s.box}>
        <Icon name="calendar" size={20} color={colors.accent} />
        <AppText variant="body" style={s.flex} color={value ? colors.text : colors.textSecondary}>{text}</AppText>
        <Icon name="chevron-down" size={20} color={colors.textSecondary} />
      </Pressable>
      <Sheet visible={open} title={label} onClose={() => setOpen(false)}>
        <View style={s.month}>
          <View style={s.head}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('events.prevYear')} disabled={!yPrevOk} onPress={() => move(-12)} style={[s.arrow, !yPrevOk && s.off]}>
              <Icon name="play-back" size={20} color={colors.accent} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('events.prevMonth')} disabled={!prevOk} onPress={() => move(-1)} style={[s.arrow, !prevOk && s.off]}>
              <Icon name="chevron-back" size={24} color={colors.accent} />
            </Pressable>
            <AppText variant="title2" weight="bold" style={s.flex} align="center">{monthName}</AppText>
            <Pressable accessibilityRole="button" accessibilityLabel={t('events.nextMonth')} disabled={!nextOk} onPress={() => move(1)} style={[s.arrow, !nextOk && s.off]}>
              <Icon name="chevron-forward" size={24} color={colors.accent} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('events.nextYear')} disabled={!yNextOk} onPress={() => move(12)} style={[s.arrow, !yNextOk && s.off]}>
              <Icon name="play-forward" size={20} color={colors.accent} />
            </Pressable>
          </View>
          <View style={s.week}>{weekdays.map((w, i) => <AppText key={i} variant="caption" weight="semibold" color={colors.textSecondary} style={s.cellText}>{w}</AppText>)}</View>
          <View style={s.grid}>
            {grid.map((g) => {
              const ok = canPick(g.key, min, max);
              const sel = g.key === value;
              return (
                <Pressable key={g.key} accessibilityRole="button" disabled={!ok} accessibilityState={{ selected: sel, disabled: !ok }}
                  accessibilityLabel={fmt(g.key, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })}
                  onPress={() => { onChange(g.key); setOpen(false); }}
                  style={[s.cell, sel && s.sel, g.key === today && !sel && s.today]}>
                  <AppText variant="body" weight={sel || g.key === today ? 'bold' : undefined}
                    color={sel ? colors.textOnAccent : !ok ? colors.textTertiary : g.inMonth ? colors.text : colors.textSecondary}
                    style={!ok ? s.strike : undefined}>{String(g.day)}</AppText>
                </Pressable>
              );
            })}
          </View>
          {onClear && value ? (
            <Pressable accessibilityRole="button" onPress={() => { onClear(); setOpen(false); }} style={s.clear}>
              <AppText variant="body" weight="semibold" color={colors.danger}>{t('events.clearDate')}</AppText>
            </Pressable>
          ) : null}
        </View>
      </Sheet>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  wrap: { gap: 6 },
  label: { paddingHorizontal: 4 },
  box: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 50, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.separator },
  flex: { flex: 1 },
  month: { padding: spacing.md },
  clear: { alignSelf: 'center', marginTop: spacing.md, minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center' },
  arrow: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.3 },
  week: { flexDirection: 'row', marginTop: spacing.sm },
  cellText: { width: `${100 / 7}%`, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  sel: { backgroundColor: colors.accent },
  today: { borderWidth: 2, borderColor: colors.accent },
  strike: { opacity: 0.5 },
}));
