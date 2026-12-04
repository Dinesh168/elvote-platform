import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { platformApi } from '@/api/adminApi';
import { readText, type PickedFile } from '@/api/upload';
import { AppText, Button, Group, LargeTitle, Row, Screen, Select } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, spacing } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { useStateChoice } from '@/features/common/useStateChoice';

/**
 * Super-admin → Assembly boundaries (spec assembly-boundary B1): upload a GeoJSON of a state's assembly outlines
 * (each AC in the file replaces its outline), list what is loaded. Admins then see their own AC outline on the Map.
 */
export default function BoundariesScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const states = useQuery({ queryKey: ['overview'], queryFn: platformApi.overview }).data?.states ?? [];
  const [state, setState] = useStateChoice(states.map((x) => x.code));
  const [file, setFile] = useState<PickedFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const list = useQuery({ queryKey: ['boundaries', state], queryFn: () => platformApi.boundaries(state), enabled: !!state });

  const pick = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/geo+json', 'application/json', '*/*'], copyToCacheDirectory: true });
    if (!r.canceled && r.assets[0]) { setFile(r.assets[0] as PickedFile); setMsg(null); }
  };
  const upload = async () => {
    if (!file) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await platformApi.uploadBoundaries(state, await readText(file));
      setFile(null);
      setMsg({ ok: true, text: t('bnd.done', { n: r.acs.length }) });
      await qc.invalidateQueries({ queryKey: ['boundaries', state] });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen back={t('platform.title')} width="medium">
      <LargeTitle title={t('bnd.title')} subtitle={t('bnd.sub')} />
      <Group header={t('bnd.upload')} footer={t('bnd.format')}>
        <View style={s.pad}>
          <Select label={t('platform.state')} value={state} onChange={setState} options={states.map((x) => ({ value: x.code, label: x.name }))} />
        </View>
        <Row title={file ? file.name : t('bnd.choose')} onPress={() => void pick()} chevron last />
      </Group>
      <View style={s.pad}>
        <Button label={busy ? t('bnd.uploading') : t('bnd.send')} disabled={!file || busy || !state} onPress={() => void upload()} />
        {msg ? <AppText variant="callout" color={msg.ok ? colors.successText : colors.danger} style={s.msg} accessibilityLiveRegion="polite">{msg.text}</AppText> : null}
      </View>
      <Group header={t('bnd.loaded', { n: list.data?.items.length ?? 0 })}>
        {!list.data ? (
          <QueryState loading={list.isLoading} error={list.isError} err={list.error} onRetry={() => void list.refetch()} />
        ) : !list.data.items.length ? (
          <Row title={t('bnd.none')} last />
        ) : list.data.items.map((x, i, arr) => (
          <Row key={x.acNo} title={`AC ${x.acNo}${x.name ? ` · ${x.name}` : ''}`} subtitle={t('bnd.points', { n: x.points })} last={i === arr.length - 1} />
        ))}
      </Group>
    </Screen>
  );
}

const s = themed(() => StyleSheet.create({
  pad: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  msg: { marginTop: spacing.md },
}));
