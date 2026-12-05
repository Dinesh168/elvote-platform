import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useTranslation } from 'react-i18next';
import { adminApi } from '@/api/adminApi';
import { API_URL } from '@/api/http';
import { AppText, Button, Group, LargeTitle, Screen } from '@/design/components';
import { ConfirmDialog } from '@/design/components/ConfirmDialog';
import { themed } from '@/design/theme';
import { colors, radius, spacing } from '@/design/tokens';
import { joinLink } from '@/features/join/joinCode';
import { teamCodeHtml } from '@/features/join/teamCodePdf';
import { useActiveMembership } from '@/stores/session';

/** The site that serves the app (the QR link opens /join there). */
const siteOrigin = () => (Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : API_URL.replace(/\/api$/, ''));
const keyOf = (mid: string) => `elvote.teamcode.${mid}`;

/**
 * Admin → Team QR code (spec usability-r2 J3; spec booth-issues-events-colours A4/A4b/B1). The server keeps the team's
 * one code, so every admin sees the same code on every phone. An admin creates it once and cannot change it; only the
 * super-admin (inside the team) can replace it. A code made before the server kept codes is sent once from the phone
 * that made it. Save as PDF prints one page with the QR.
 */
export default function TeamQr() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const m = useActiveMembership();
  const mid = m?.id ?? '';
  const sup = !!m?.asSuperAdmin;
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['joinCode', mid], queryFn: () => adminApi.joinCode(mid), enabled: !!mid });
  const code = q.data?.code ?? null;

  // B1: the server has only the old hash; this phone may still remember the code it made.
  useEffect(() => {
    if (!mid || !q.data || q.data.code || !q.data.exists) return;
    void AsyncStorage.getItem(keyOf(mid)).then(async (c) => {
      if (!c) return;
      await adminApi.adoptJoinCode(mid, c).then(() => qc.invalidateQueries({ queryKey: ['joinCode', mid] }), () => undefined);
    }).catch(() => undefined);
  }, [mid, q.data, qc]);

  const create = async () => {
    setAsk(false);
    setBusy(true);
    setError(null);
    try {
      const r = await adminApi.newJoinCode(mid);
      await AsyncStorage.setItem(keyOf(mid), r.code).catch(() => undefined);
      qc.setQueryData(['joinCode', mid], { code: r.code, exists: true });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const link = code ? joinLink(siteOrigin(), code) : '';
  const team = m ? `${m.look?.appName || m.partyName} · ${t('admin.acTitle', { no: m.acNo, name: m.acName })}` : '';

  const savePdf = async () => {
    if (!code) return;
    setError(null);
    try {
      const html = await teamCodeHtml({ code, link, team, howTo: t('qr.howTo'), codeLabel: t('qr.codeLabel') });
      if (Platform.OS === 'web') { await Print.printAsync({ html }); return; }
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: t('qr.pdf') });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Screen width="narrow" back={t('admin.tabs.more')}>
      <LargeTitle title={t('qr.title')} subtitle={team} />
      {code ? (
        <View style={s.card} accessible accessibilityLabel={t('qr.a11y', { code })}>
          <View style={s.qr}><QRCode value={link} size={220} color={colors.text} backgroundColor={colors.surface} /></View>
          <AppText variant="footnote" color={colors.textSecondary}>{t('qr.codeLabel')}</AppText>
          <AppText variant="largeTitle" weight="bold" tabular style={s.code} selectable>{code}</AppText>
          <AppText variant="callout" color={colors.textSecondary} align="center">{t('qr.howTo')}</AppText>
        </View>
      ) : q.data ? (
        <Group footer={q.data.exists ? (sup ? t('qr.lostSup') : t('qr.lost')) : t('qr.noneHint')}>
          <View style={s.empty}><AppText variant="body" align="center">{q.data.exists ? t('qr.lostTitle') : t('qr.none')}</AppText></View>
        </Group>
      ) : q.isError ? (
        <View style={s.btns}>
          <AppText variant="callout" color={colors.danger}>{(q.error as Error).message}</AppText>
          <Button kind="tinted" block label={t('common.retry')} onPress={() => void q.refetch()} />
        </View>
      ) : null}
      {error ? <AppText variant="footnote" color={colors.danger} style={s.err} accessibilityRole="alert">{error}</AppText> : null}
      <View style={s.btns}>
        {code ? <Button block label={t('qr.pdf')} onPress={() => void savePdf()} /> : null}
        {code ? <Button block kind="tinted" label={t('qr.share')} onPress={() => void Share.share({ message: t('qr.shareText', { team, code, link }) })} /> : null}
        {/* A4: admins create once; only the super-admin can replace. */}
        {q.data && !q.data.exists ? <Button block label={t('qr.create')} disabled={busy || !mid} onPress={() => void create()} /> : null}
        {q.data?.exists && sup ? <Button block kind="danger" label={t('qr.replace')} disabled={busy} onPress={() => setAsk(true)} /> : null}
      </View>
      <ConfirmDialog visible={ask} onDismiss={() => setAsk(false)} title={t('qr.newTitle')} message={t('qr.newBody')}
        actions={[{ label: t('common.cancel'), style: 'cancel', onPress: () => setAsk(false) }, { label: t('qr.replace'), style: 'destructive', onPress: () => void create() }]} />
    </Screen>
  );
}

const s = themed(() => StyleSheet.create({
  card: { marginHorizontal: spacing.lg, marginTop: spacing.md, padding: spacing.xl, borderRadius: radius.lg, backgroundColor: colors.surface, alignItems: 'center', gap: spacing.sm },
  qr: { padding: spacing.md, backgroundColor: colors.surface },
  code: { letterSpacing: 4 },
  empty: { padding: spacing.xl },
  err: { paddingHorizontal: spacing.xl },
  btns: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.md },
}));
