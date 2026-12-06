/**
 * The team's leader for volunteers, view only (spec leader-photo LP6, LP7).
 * - LeaderCardModal: opened from the header person — big photo, candidate name, party, assembly, ballot number, slogan.
 * - LeaderGroup: "Your leader" on the volunteer's own Profile. Hidden when the team has no candidate name.
 */
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, Group, Icon } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, radius, spacing } from '@/design/tokens';
import { fileUrl } from '@/features/session/customer';
import { useActiveMembership } from '@/stores/session';
import { Circle, PhotoViewer } from './LeaderPhoto';

function useLeader() {
  const { t } = useTranslation();
  const m = useActiveMembership();
  const name = (m?.look?.candidateName ?? '').trim();
  return {
    name,
    url: fileUrl(m?.look?.candidatePhotoUrl),
    party: m?.partyName ?? '',
    ac: m ? t('admin.acTitle', { no: m.acNo, name: m.acName }) : '',
    ballot: m?.look?.ballotNo ? `${t('cms.ballot')} ${m.look.ballotNo}` : null,
    slogan: m?.look?.slogan?.trim() || null,
  };
}

export function LeaderCardModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const l = useLeader();
  const [view, setView] = useState(false);
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.scrim} onPress={onClose} accessible={false}>
        <Pressable style={s.card} testID="leader-card" onPress={() => {}} accessible={false}>
          <Pressable style={s.close} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('pp.close')} hitSlop={8}>
            <Icon name="close" size={22} color={colors.textSecondary} />
          </Pressable>
          <AppText variant="footnote" color={colors.textSecondary}>{t('pp.leader')}</AppText>
          <Circle url={l.url} name={l.name} size={144} onPress={() => setView(true)} testID="leader-photo" />
          <AppText variant="title2" weight="bold" align="center">{l.name}</AppText>
          {l.party ? <AppText variant="callout" color={colors.textSecondary} align="center">{l.party}</AppText> : null}
          {l.ac ? <AppText variant="callout" color={colors.textSecondary} align="center">{l.ac}</AppText> : null}
          {l.ballot ? <AppText variant="headline" align="center">{l.ballot}</AppText> : null}
          {l.slogan ? <AppText variant="callout" align="center">{l.slogan}</AppText> : null}
        </Pressable>
      </Pressable>
      <PhotoViewer url={l.url} visible={view} onClose={() => setView(false)} label={l.name} />
    </Modal>
  );
}

export function LeaderGroup() {
  const { t } = useTranslation();
  const l = useLeader();
  const [view, setView] = useState(false);
  if (!l.name) return null;
  return (
    <Group header={t('pp.leader')}>
      <View style={s.row}>
        <Circle url={l.url} name={l.name} size={64} onPress={() => setView(true)} testID="leader-photo" />
        <View style={s.flex}>
          <AppText variant="headline" numberOfLines={2}>{l.name}</AppText>
          {l.party ? <AppText variant="footnote" color={colors.textSecondary} numberOfLines={2}>{l.party}</AppText> : null}
          {l.ballot ? <AppText variant="footnote" color={colors.textSecondary}>{l.ballot}</AppText> : null}
        </View>
      </View>
      <PhotoViewer url={l.url} visible={view} onClose={() => setView(false)} label={l.name} />
    </Group>
  );
}

const s = themed(() => StyleSheet.create({
  scrim: { flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: { width: '100%', maxWidth: 380, alignItems: 'center', gap: spacing.sm, padding: spacing.lg, paddingTop: spacing.xl, borderRadius: radius.lg, backgroundColor: colors.surface },
  close: { position: 'absolute', top: spacing.sm, right: spacing.sm, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  flex: { flex: 1, minWidth: 0 },
}));
