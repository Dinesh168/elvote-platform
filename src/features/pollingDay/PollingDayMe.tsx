import { useTranslation } from 'react-i18next';
import { Group, IconSquare, Row } from '@/design/components';
import { colors } from '@/design/tokens';
import { usePollingDay } from '@/features/pollingDay/PollingGate';
import { useAgo } from '@/features/pollingDay/PollingView';
import { usePresence } from '@/features/pollingDay/tracker';
import { localeOf } from '@/i18n';

/** Polling day on Me (spec polling-day V1–V3): the date before, the live status during. */
export function PollingDayMe() {
  const { t, i18n } = useTranslation();
  const { day, active } = usePollingDay();
  const local = usePresence((st) => st.local);
  const perm = usePresence((st) => st.permission);
  const queue = usePresence((st) => st.queue.length);
  const lastSentAt = usePresence((st) => st.lastSentAt);
  const ago = useAgo();
  if (!day) return null;
  const date = new Date(`${day.date}T12:00:00Z`).toLocaleDateString(localeOf(i18n.language), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  if (!active) {
    return (
      <Group header={t('pd.meTitle')}>
        <Row title={day.name} subtitle={t('pd.meNext', { date, from: day.opensAt, to: day.closesAt })} leading={<IconSquare name="calendar" bg={colors.accent} />} last />
      </Group>
    );
  }
  const st = local?.status ?? 'checking';
  const dist = local?.distanceM != null ? ` · ${t('pd.m', { m: local.distanceM })}` : '';
  return (
    <Group header={t('pd.meTitle')} footer={t('pd.gateWhy')}>
      <Row title={t(`pd.st.${st}`)} subtitle={`${local?.partNo ? t('common.booth', { no: local.partNo }) : ''}${dist}`}
        leading={<IconSquare name={st === 'away' ? 'warning' : st === 'at_booth' ? 'checkmark-circle' : 'locate'} bg={st === 'away' ? colors.danger : st === 'at_booth' ? colors.success : colors.accent} />} />
      <Row title={perm ? t(`pd.meMode.${perm}`) : t('pd.st.checking')} subtitle={queue ? t('pd.meWaiting') : lastSentAt ? t('pd.meSent', { when: ago(new Date(lastSentAt).toISOString()) }) : undefined}
        leading={<IconSquare name="navigate" bg={colors.accent} />} last />
    </Group>
  );
}

