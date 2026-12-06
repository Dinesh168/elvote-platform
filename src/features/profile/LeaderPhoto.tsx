/**
 * The team's one leader (candidate) photo (spec leader-photo LP1–LP5). Owner 2026-12-06: candidate photo = admin photo.
 * - LeaderPhoto: large circle on Profile; tap → full screen. `editable` (admins): Add / Change photo, Remove photo (asks first).
 *   The server takes the team from the admin's membership (POST/DELETE /v1/m/:mid/leader-photo).
 * - MeAvatar: the small "you" circle (Settings row, side menu): admins → team photo, volunteers → own initials.
 * - PhotoViewer: full-screen view, ✕ closes.
 */
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { adminApi } from '@/api/adminApi';
import { appendFile } from '@/api/upload';
import { AppText, Button, Icon } from '@/design/components';
import { ConfirmDialog } from '@/design/components/ConfirmDialog';
import { themed } from '@/design/theme';
import { colors, spacing } from '@/design/tokens';
import { fileUrl } from '@/features/session/customer';
import { loadMe } from '@/features/session/session';
import { initialsOf } from '@/features/shell/identity';
import { useActiveMembership, useSession } from '@/stores/session';

export const LEADER_PHOTO_MAX = 1024 * 1024;

export function PhotoViewer({ url, visible, onClose, label }: { url: string | null; visible: boolean; onClose: () => void; label: string }) {
  const { t } = useTranslation();
  if (!visible || !url) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.viewer} testID="leader-viewer">
        <Image source={{ uri: url }} style={s.big} resizeMode="contain" accessibilityLabel={label} />
        <Pressable style={s.close} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('pp.close')} hitSlop={8}>
          <Icon name="close" size={28} color={colors.textOnAccent} />
        </Pressable>
      </View>
    </Modal>
  );
}

/** Photo or initials in a circle. `onPress` makes it a button (only when there is a photo to view). */
export function Circle({ url, name, size, onPress, testID }: { url: string | null; name: string; size: number; onPress?: () => void; testID?: string }) {
  const { t } = useTranslation();
  const circle = { width: size, height: size, borderRadius: size / 2 };
  const body = url ? (
    <Image source={{ uri: url }} style={[s.circle, circle]} testID={testID ? `${testID}-img` : undefined} />
  ) : (
    <View style={[s.circle, circle, { backgroundColor: colors.accent }]}>
      <AppText variant={size >= 80 ? 'title2' : 'headline'} weight="bold" color={colors.textOnAccent}>{initialsOf(name) || '?'}</AppText>
    </View>
  );
  if (!url || !onPress) {
    return <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={url ? name : t('pp.noTeamPhoto')}>{body}</View>;
  }
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={t('pp.teamPhotoA11y')} onPress={onPress} style={({ pressed }) => [pressed && { opacity: 0.8 }]}>
      {body}
    </Pressable>
  );
}

export function LeaderPhoto({ size = 112, editable = false, name }: { size?: number; editable?: boolean; name: string }) {
  const { t } = useTranslation();
  const m = useActiveMembership();
  const url = fileUrl(m?.look?.candidatePhotoUrl);
  const [view, setView] = useState(false);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const fail = (e: unknown) => setMsg({ ok: false, text: /network|fetch|connection/i.test((e as Error)?.message ?? '') ? t('pp.noConn') : (e as Error).message });

  const pick = async () => {
    if (!m) return;
    setMsg(null);
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.5 });
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    if (a.fileSize && a.fileSize > LEADER_PHOTO_MAX) return setMsg({ ok: false, text: t('pp.tooBig') });
    setBusy(true);
    try {
      const form = new FormData();
      await appendFile(form, 'file', { uri: a.uri, name: a.fileName ?? 'photo.jpg', type: a.mimeType ?? 'image/jpeg', file: a.file ?? null });
      await adminApi.uploadLeaderPhoto(m.id, form);
      await loadMe();
      setMsg({ ok: true, text: t('pp.saved') });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setAsk(false);
    if (!m) return;
    setBusy(true);
    setMsg(null);
    try {
      await adminApi.removeLeaderPhoto(m.id);
      await loadMe();
      setMsg({ ok: true, text: t('pp.removed') });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.wrap}>
      <Circle url={url} name={name} size={size} onPress={() => setView(true)} testID="leader-photo" />
      {editable ? (
        <View style={s.btns}>
          <Button kind="tinted" compact label={url ? t('pp.changePhoto') : t('pp.addPhoto')} onPress={() => void pick()} disabled={busy} />
          {url ? <Button kind="plain" compact label={t('pp.removePhoto')} onPress={() => setAsk(true)} disabled={busy} /> : null}
        </View>
      ) : null}
      {msg ? <AppText variant="footnote" align="center" color={msg.ok ? colors.successText : colors.danger}>{msg.text}</AppText> : null}
      <PhotoViewer url={url} visible={view} onClose={() => setView(false)} label={m?.look?.candidateName || name} />
      <ConfirmDialog visible={ask} title={t('pp.removeAsk')} onDismiss={() => setAsk(false)}
        actions={[{ label: t('common.cancel'), style: 'cancel', onPress: () => setAsk(false) }, { label: t('pp.removePhoto'), style: 'destructive', onPress: () => void remove(), testID: 'leader-remove-confirm' }]} />
    </View>
  );
}

/** Small "you" circle: admins see the team photo, volunteers their own initials. */
export function MeAvatar({ size = 52 }: { size?: number }) {
  const m = useActiveMembership();
  const name = useSession((st) => st.me?.user.name) ?? '';
  const url = m?.role === 'admin' ? fileUrl(m.look?.candidatePhotoUrl) : null;
  return <Circle url={url} name={name} size={size} testID="me-avatar" />;
}

const s = themed(() => StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.sm },
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  btns: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', justifyContent: 'center' },
  viewer: { flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  big: { width: '100%', height: '80%' },
  close: { position: 'absolute', top: 48, right: 20, width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.overlay },
}));
