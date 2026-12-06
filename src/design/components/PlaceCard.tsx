/**
 * spec dec06-fixes R4: one tidy card for a booth / zone / area row.
 *   [no] Name (wraps, up to 3 lines) ............ 45%  ›
 *        counts line (votes, done / targeted…)
 *        [bar]
 *        status line (Strong · Lost by 120)
 * The name never shares its line with the numbers, so long names cannot squeeze or overlap them.
 */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../tokens';
import { AppText } from './AppText';
import { Icon } from './Icon';

export interface PlaceCardProps {
  no?: string | number; badgeColor?: string; title: string; pct?: string; pctColor?: string;
  /** Small lines right under the % (right-aligned), e.g. (1,230 / 3,400) and ▲ 2.1 */
  pctSub?: ReactNode;
  line2?: ReactNode; line3?: string; children?: ReactNode; onPress?: () => void; a11yLabel?: string; borderColor?: string; last?: boolean; boxed?: boolean;
}

export function PlaceCard({ no, badgeColor, title, pct, pctColor, pctSub, line2, line3, children, onPress, a11yLabel, borderColor, last, boxed }: PlaceCardProps) {
  const body = (
    <>
      <View style={st.top}>
        {no !== undefined ? (
          <View style={[st.badge, { backgroundColor: badgeColor ?? colors.accent }]}>
            <AppText variant="headline" color={colors.textOnAccent} tabular numberOfLines={1}>{String(no)}</AppText>
          </View>
        ) : null}
        <AppText variant="headline" style={st.title} numberOfLines={3}>{title}</AppText>
        {pct ? (
          <View style={st.right}>
            <AppText variant="headline" weight="bold" tabular color={pctColor ?? colors.text} style={st.pct}>{pct}</AppText>
            {pctSub}
          </View>
        ) : null}
        {onPress ? <Icon name="chevron-forward" size={18} color={colors.textSecondary} /> : null}
      </View>
      {line2 ? (typeof line2 === 'string' ? <AppText variant="callout" tabular color={colors.textSecondary}>{line2}</AppText> : line2) : null}
      {children}
      {line3 ? <AppText variant="footnote" color={colors.textSecondary}>{line3}</AppText> : null}
    </>
  );
  const style = [st.card, boxed ? [st.boxed, { borderColor: borderColor ?? colors.separator }] : !last && st.sep];
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={a11yLabel ?? [no, title, pct].filter(Boolean).join(', ')} onPress={onPress}
      style={({ pressed }) => [...style, pressed && { opacity: 0.75 }]}>{body}</Pressable>
  ) : (
    <View accessible accessibilityLabel={a11yLabel ?? [no, title, pct].filter(Boolean).join(', ')} style={style}>{body}</View>
  );
}

const st = StyleSheet.create({
  card: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: 6, backgroundColor: colors.surface },
  boxed: { marginHorizontal: spacing.lg, borderRadius: 18, borderWidth: 2, paddingHorizontal: spacing.md },
  sep: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badge: { minWidth: 44, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  title: { flex: 1, minWidth: 0 },
  right: { alignItems: 'flex-end', marginLeft: spacing.xs, gap: 2 },
  pct: { fontSize: 20 },
});
