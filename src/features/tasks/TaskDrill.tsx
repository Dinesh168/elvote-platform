/** spec dec06-fixes I1: a task's progress from the level it was made for, down to booths (tap to narrow; Back goes up). */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Drive } from '@/api/adminApi';
import { AppText, BarList, Icon } from '@/design/components';
import { colors, spacing } from '@/design/tokens';
import { groupsAt, levelsFor, within, type Path } from './drill';

const fmt = (n: number) => n.toLocaleString('en-IN');

export function TaskDrill({ drive }: { drive: Drive }) {
  const { t } = useTranslation();
  const booths = drive.byBooth ?? [];
  const levels = levelsFor(drive.scopeKind, booths);
  const [path, setPath] = useState<Path>([]);
  const level = levels[Math.min(path.length, levels.length - 1)];
  const rows = groupsAt(within(booths, path), level, t('trend.noZone'));
  const last = path.length >= levels.length - 1;
  if (!booths.length) {
    // older server: zones only
    return <BarList a11yLabel={drive.name} max={100} items={drive.byZone.map((z) => ({ key: z.zone, label: z.zone, value: z.pct, display: `${z.pct}% · ${fmt(z.completed)}/${fmt(z.targeted)}` }))} />;
  }
  return (
    <View>
      {path.length ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={() => setPath(path.slice(0, -1))} style={({ pressed }) => [s.crumb, pressed && { opacity: 0.6 }]}>
          <Icon name="chevron-back" size={20} color={colors.accent} />
          <AppText variant="callout" color={colors.accent} numberOfLines={2} style={{ flex: 1 }}>{path.map((p) => p.label).join(' › ')}</AppText>
        </Pressable>
      ) : null}
      <AppText variant="footnote" color={colors.textSecondary} style={s.head}>{t(`tdrill.${level}`)}</AppText>
      <BarList a11yLabel={`${drive.name}: ${t(`tdrill.${level}`)}`} max={100}
        items={rows.map((g) => ({ key: g.key, label: g.label, value: g.pct, display: `${g.pct}% · ${fmt(g.completed)}/${fmt(g.targeted)}` }))}
        onPress={last ? undefined : (key) => { const g = rows.find((x) => x.key === key); if (g) setPath([...path, { level, key, label: g.label }]); }} />
    </View>
  );
}

const s = StyleSheet.create({
  crumb: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, minHeight: 44 },
  head: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs, textTransform: 'uppercase' },
});
