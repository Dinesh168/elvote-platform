/**
 * spec dec06-fixes I4: Directions to the booth. One booth → Google Maps opens with directions; several booths → pick one
 * first. Booths with no location yet are shown but cannot be picked.
 */
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, Button, ChoiceRow, Icon, Sheet } from '@/design/components';
import { colors, spacing } from '@/design/tokens';
import { useBooths, useBoothText } from '@/features/data';

/** Google Maps directions (opens the Maps app on phones, the website elsewhere). */
export const directionsUrl = (lat: number, lng: number) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

export interface BoothPoint { no: number; name: string; lat?: number | null; lng?: number | null }
/** What the button does: open one booth, ask which booth, or nothing to open. */
export function directionsPlan(booths: BoothPoint[]): { kind: 'open'; url: string } | { kind: 'pick' } | { kind: 'none' } {
  const located = booths.filter((b) => b.lat != null && b.lng != null);
  if (!located.length) return { kind: 'none' };
  if (booths.length === 1) return { kind: 'open', url: directionsUrl(located[0].lat!, located[0].lng!) };
  return { kind: 'pick' };
}

export function DirectionsButton({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const { boothText } = useBoothText();
  const booths = (useBooths().data ?? []) as BoothPoint[];
  const [pick, setPick] = useState(false);
  if (!booths.length) return null;
  const plan = directionsPlan(booths);
  const open = (url: string) => void Linking.openURL(url).catch(() => undefined);
  return (
    <View style={compact ? undefined : s.wrap}>
      <Button kind="tinted" compact={compact} icon={<Icon name="navigate" size={20} color={plan.kind === 'none' ? colors.textTertiary : colors.accent} />}
        label={t('dir.button')} disabled={plan.kind === 'none'} a11yLabel={plan.kind === 'none' ? `${t('dir.button')}. ${t('dir.noLocation')}` : t('dir.button')}
        onPress={() => (plan.kind === 'open' ? open(plan.url) : plan.kind === 'pick' ? setPick(true) : undefined)} />
      {plan.kind === 'none' && !compact ? <AppText variant="footnote" color={colors.textSecondary}>{t('dir.noLocation')}</AppText> : null}
      <Sheet visible={pick} title={t('dir.which')} onClose={() => setPick(false)}>
        {booths.map((b, i) => {
          const ok = b.lat != null && b.lng != null;
          return (
            <ChoiceRow key={b.no} title={`${t('common.booth', { no: b.no })} · ${boothText(b.no, b.name)}`} subtitle={ok ? undefined : t('dir.noLocation')}
              selected={false} last={i === booths.length - 1}
              onPress={ok ? () => { setPick(false); open(directionsUrl(b.lat!, b.lng!)); } : () => undefined} />
          );
        })}
      </Sheet>
    </View>
  );
}

const s = StyleSheet.create({ wrap: { paddingHorizontal: spacing.lg, gap: spacing.xs, marginBottom: spacing.sm } });
