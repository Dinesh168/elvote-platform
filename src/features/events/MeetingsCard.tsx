/**
 * spec trend-meetings-places A1: Meetings card on the admin dashboard and place pages — Scheduled (end time not
 * passed), Completed (end time passed, automatic) and Cancelled for the place the admin is looking at. Tap a count to
 * see those meetings.
 */
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { eventsApi, type MeetingPlace, type MeetingStatus } from '@/api/eventsApi';
import { ShortcutTile, TileGroup } from '@/design/components';
import { useActiveMembership } from '@/stores/session';
import type { Scope } from '@/features/easy/admin/scope';

/** The dashboard scope as a meetings place (booth wins over the group). */
export function placeOfScope(s: Scope): MeetingPlace {
  if (s.booth) return { booth: s.booth };
  if (!s.key) return {};
  return s.view === 'zone' ? { zone: s.key } : s.view === 'block' ? { block: s.key } : { area: s.key };
}

const STATUSES: { k: MeetingStatus; icon: string; tone: 'target' | 'our' | 'grey' }[] = [
  { k: 'scheduled', icon: 'calendar', tone: 'target' },
  { k: 'completed', icon: 'checkmark-done', tone: 'our' },
  { k: 'cancelled', icon: 'close-circle', tone: 'grey' },
];

export function MeetingsCard({ scope, placeName }: { scope: Scope; placeName: string }) {
  const { t } = useTranslation();
  const mid = useActiveMembership()?.id ?? '';
  const place = placeOfScope(scope);
  const q = useQuery({ queryKey: ['meetingSummary', mid, place], queryFn: () => eventsApi.summary(mid, place), enabled: !!mid, staleTime: 60_000 });
  const d = q.data;
  if (!d) return null;
  const none = d.scheduled + d.completed + d.cancelled === 0;
  return (
    <View>
      <TileGroup title={t('meet.title')} icon="calendar" note={none ? t('meet.none') : undefined}>
        {STATUSES.map((x) => (
          <ShortcutTile key={x.k} icon={x.icon} tone={x.tone} num={String(d[x.k])} word={t(`meet.${x.k}`)}
            onPress={() => router.push({ pathname: '/admin/meetings', params: { status: x.k, name: placeName, ...Object.fromEntries(Object.entries(place).map(([k, v]) => [k, String(v)])) } })} />
        ))}
      </TileGroup>
    </View>
  );
}
