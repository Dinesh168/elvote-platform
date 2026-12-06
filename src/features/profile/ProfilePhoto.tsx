/**
 * The signed-in person's own photo (spec profile-photo P1, P2): a large circle (initials when none). Tap → full screen.
 * `editable`: "Add photo" / "Change photo" (gallery only, owner decision 4) and "Remove photo" (asks first).
 * Only the person themselves can change it (owner decision 1): the server takes the user from the sign-in token.
 */
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/adminApi';
import { appendFile } from '@/api/upload';
import { AppText, Button, Icon } from '@/design/components';
import { ConfirmDialog } from '@/design/components/ConfirmDialog';
import { themed } from '@/design/theme';
import { colors, spacing } from '@/design/tokens';
import { fileUrl } from '@/features/session/customer';
import { loadMe } from '@/features/session/session';
import { initialsOf } from '@/features/shell/identity';
import { useSession } from '@/stores/session';

export const PHOTO_MAX = 2 * 1024 * 1024;

export function ProfilePhoto({ size = 112, editable = false }: { size?: number; editable?: boolean }) {
  const { t } = useTranslation();
  const user = useSession((st) => st.me?.user);
  const tint = colors.accent;
  const url = fileUrl(user?.photoUrl);
  const [view, setView] = useState(false);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const fail = (e: unknown) => setMsg({ ok: false, text: /network|fetch|connection/i.test((e as Error)?.message ?? '') ? t('pp.noConn') : (e as Error).message });

  const pick = async () => {
    setMsg(null);
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.5 });
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    if (a.fileSize && a.fileSize > PHOTO_MAX) return setMsg({ ok: false, text: t('pp.tooBig') });
    setBusy(true);
    try {
      const form = new FormData();
      await appendFile(form, 'file', { uri: a.uri, name: a.fileName ?? 'photo.jpg', type: a.mimeType ?? 'image/jpeg', file: a.file ?? null });
      await authApi.uploadPhoto(form);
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
    setBusy(true);
    setMsg(null);
    try {
      await authApi.removePhoto();
      await loadMe();
      setMsg({ ok: true, text: t('pp.removed') });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const circle = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={s.wrap}>
      <Pressable accessibilityRole={url ? 'button' : 'image'} accessibilityLabel={url ? t('pp.photoA11y') : t('pp.noPhoto')} disabled={!url} onPress={() => setView(true)}
        testID="profile-photo" style={({ pressed }) => [pressed && { opacity: 0.8 }]}>
        {url ? (
          <Image source={{ uri: url }} style={[s.circle, circle]} />
        ) : (
          <View style={[s.circle, circle, { backgroundColor: tint }]}>
            <AppText variant="title2" weight="bold" color={colors.textOnAccent}>{initialsOf(user?.name ?? '') || '?'}</AppText>
          </View>
        )}
      </Pressable>
      {editable ? (
        <View style={s.btns}>
          <Button kind="tinted" compact label={url ? t('pp.changePhoto') : t('pp.addPhoto')} onPress={() => void pick()} disabled={busy} />
          {url ? <Button kind="plain" compact label={t('pp.removePhoto')} onPress={() => setAsk(true)} disabled={busy} /> : null}
        </View>
      ) : null}
      {msg ? <AppText variant="footnote" align="center" color={msg.ok ? colors.successText : colors.danger}>{msg.text}</AppText> : null}

      <Modal visible={view} transparent animationType="fade" onRequestClose={() => setView(false)}>
        <Pressable style={s.viewer} onPress={() => setView(false)} accessibilityRole="button" accessibilityLabel={t('pp.close')}>
          {url ? <Image source={{ uri: url }} style={s.big} resizeMode="contain" accessibilityLabel={user?.name ?? ''} /> : null}
          <View style={s.close}><Icon name="close" size={28} color={colors.textOnAccent} /></View>
        </Pressable>
      </Modal>
      <ConfirmDialog visible={ask} title={t('pp.removeAsk')} onDismiss={() => setAsk(false)}
        actions={[{ label: t('common.cancel'), style: 'cancel', onPress: () => setAsk(false) }, { label: t('pp.removePhoto'), style: 'destructive', onPress: () => void remove(), testID: 'photo-remove-confirm' }]} />
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.sm },
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  btns: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', justifyContent: 'center' },
  viewer: { flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  big: { width: '100%', height: '80%' },
  close: { position: 'absolute', top: 48, right: 20, width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.overlay },
}));
