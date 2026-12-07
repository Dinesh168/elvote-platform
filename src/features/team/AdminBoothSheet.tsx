/**
 * spec admin-booths: a team admin changes one volunteer's booths (Team → Approved → Booths).
 * The same picker as the super-admin (search, tick boxes, "also: …"), plus what the save would do: Add / Remove,
 * crowded booths (AB9), open tasks taken away (AB12), unsent changes on the volunteer's phone (AB3).
 * The save carries the list it started from, so a change made meanwhile by someone else is refused (AB16).
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { adminApi, type TeamMember } from '@/api/adminApi';
import { AppText } from '@/design/components';
import { colors } from '@/design/tokens';
import { BoothEditorSheet, type BoothSource } from '@/features/platform/BoothSelect';
import { othersByBooth } from '@/features/platform/boothPick';
import { useNotice } from '@/stores/notice';

export function AdminBoothSheet({ mid, person, team, onClose }: { mid: string; person: TeamMember; team: TeamMember[]; onClose: () => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const info = useQuery({ queryKey: ['boothInfo', mid, person.membershipId], queryFn: () => adminApi.boothInfo(mid, person.membershipId), staleTime: 0, gcTime: 0 });
  const source = useMemo<BoothSource>(() => ({
    key: ['abBooths', mid],
    load: async () => (await adminApi.map(mid)).map((b) => ({ no: b.no, name: b.name, area: b.zone })),
  }), [mid]);
  const others = useMemo(() => othersByBooth(team, person.membershipId), [team, person.membershipId]);
  const d = info.data;
  // spec admin-booths AB20: Save and the Add / Remove line stay in a fixed bar; the list fits the phone.
  return (
    <BoothEditorSheet title={t('ab.title', { name: person.name })} onClose={onClose}
      top={info.isLoading ? <AppText variant="callout" color={colors.textSecondary}>{t('sab.loading')}</AppText>
        : info.isError ? <AppText variant="callout" color={colors.danger} accessibilityRole="alert">{t('ab.loadError')}</AppText> : null}
      source={source} name={person.name} current={d?.booths} others={others} unsent={d?.unsent} lastSyncAt={d?.lastSyncAt} tasks={d?.tasks}
      onSave={async (booths) => {
        if (!d) return;
        await adminApi.setBooths(mid, person.membershipId, booths, d.booths);
        await qc.invalidateQueries({ queryKey: ['team', mid] });
        useNotice.getState().show(t('ab.saved'));
        onClose();
      }} />
  );
}
