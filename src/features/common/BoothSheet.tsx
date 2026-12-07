import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ChoiceRow, Sheet } from '@/design/components';
import { useBooths, useBoothText } from '@/features/data';
import { usePrefs } from '@/stores/prefs';
import { refreshBooths } from '@/features/session/boothRefresh';
import { useActiveMembership, useSession } from '@/stores/session';

/** Choose booth (one booth at a time, spec V-GEN). */
export function BoothSheet({ visible, onClose, subtitleFor }: { visible: boolean; onClose: () => void; subtitleFor?: (no: number) => string | undefined }) {
  const { boothText } = useBoothText();
  const { t } = useTranslation();
  // spec admin-booths AB18: opening the chooser checks the booths first, and only booths held now are listed.
  const mode = useSession((s) => s.mode);
  const mine = useActiveMembership()?.booths;
  useEffect(() => { if (visible) void refreshBooths({ force: true }); }, [visible]);
  const booths = (useBooths().data ?? []).filter((b) => mode !== 'volunteer' || !mine || mine.includes(b.no));
  const booth = usePrefs((s) => s.booth);
  const setBooth = usePrefs((s) => s.setBooth);
  return (
    <Sheet visible={visible} title={t('common.chooseBooth')} onClose={onClose} footer={t('common.oneBooth')}>
      {booths.map((b, i) => (
        <ChoiceRow
          key={b.no}
          title={`${t('common.booth', { no: b.no })} · ${boothText(b.no, b.name)}`}
          subtitle={subtitleFor?.(b.no)}
          selected={b.no === booth}
          last={i === booths.length - 1}
          onPress={() => {
            setBooth(b.no);
            onClose();
          }}
        />
      ))}
    </Sheet>
  );
}
