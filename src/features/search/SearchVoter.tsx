/**
 * spec admin-fixes-r1 A1: Search voter. Any voter of the assembly by EPIC, or by name (3+ letters) with an
 * optional address (house number or locality) and age (±2 years). Tapping a result opens that booth's voter list with
 * the voter's card open; Back returns here with the results kept.
 * spec dec06-fixes I3: admins can also search by mobile number.
 * spec dec06-fixes I2: volunteers get the same search over the whole assembly, view only (plain cards, no tap, no mobile search).
 */
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { adminApi } from '@/api/adminApi';
import type { Voter } from '@/api/types';
import { AppText, Button, Field, Icon, LargeTitle, Screen, SegmentedControl } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, easy, group, spacing } from '@/design/tokens';
import { loadErrorText } from '@/features/common/QueryState';
import { relText } from '@/features/voters/rel';
import { useActiveMembership } from '@/stores/session';

type By = 'epic' | 'name' | 'mobile';

export function SearchVoterPage({ volunteer = false }: { volunteer?: boolean }) {
  const { t } = useTranslation();
  const m = useActiveMembership();
  const mid = m?.id ?? '';
  const [by, setBy] = useState<By>('epic');
  const [epic, setEpic] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [age, setAge] = useState('');
  const [mobile, setMobile] = useState('');
  const [hint, setHint] = useState<string | null>(null);
  const q = useMutation({ mutationFn: (f: Parameters<typeof adminApi.searchVoters>[1]) => adminApi.searchVoters(mid, f) });

  const go = () => {
    setHint(null);
    if (by === 'mobile') {
      const d = mobile.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
      if (!/^[6-9]\d{9}$/.test(d)) { setHint(t('asearch.mobileShort')); return; }
      q.mutate({ mobile: d });
    } else if (by === 'epic') {
      const e = epic.replace(/\s/g, '').toUpperCase();
      if (e.length < 4) { setHint(t('asearch.epicShort')); return; }
      q.mutate({ epic: e });
    } else {
      if (name.trim().length < 3) { setHint(t('asearch.short')); return; }
      const a = Number(age);
      q.mutate({ name: name.trim(), address: address.trim() || undefined, age: Number.isInteger(a) && a >= 18 && a <= 125 ? a : undefined });
    }
  };
  const open = (v: Voter) => router.push({ pathname: '/admin/avoters', params: { booth: String(v.booth), q: v.epic, open: v.id, from: t('asearch.title') } });

  return (
    <Screen back={volunteer ? t('common.back') : t('admin.tabs.dashboard')} width="narrow">
      <LargeTitle title={t('asearch.title')} subtitle={m ? `${t('asearch.sub')} · ${t('admin.acTitle', { no: m.acNo, name: m.acName })}` : undefined} />
      <View style={s.form}>
        <SegmentedControl<By> value={by} onChange={(v) => { setBy(v); setHint(null); q.reset(); }}
          options={[{ value: 'epic', label: t('asearch.byEpic') }, { value: 'name', label: t('asearch.byName') }, ...(volunteer ? [] : [{ value: 'mobile' as const, label: t('asearch.byMobile') }])]} />
        {by === 'mobile' ? (
          <Field label={t('asearch.mobile')} value={mobile} onChangeText={(x) => setMobile(x.replace(/[^\d+ ]/g, '').slice(0, 16))} placeholder={t('asearch.mobilePh')}
            keyboardType="phone-pad" returnKeyType="search" onSubmitEditing={go} />
        ) : by === 'epic' ? (
          <Field label={t('asearch.epic')} value={epic} onChangeText={setEpic} placeholder={t('asearch.epicPh')} autoCapitalize="characters" autoCorrect={false}
            returnKeyType="search" onSubmitEditing={go} />
        ) : (
          <>
            <Field label={t('asearch.name')} value={name} onChangeText={setName} placeholder={t('asearch.namePh')} autoCorrect={false} returnKeyType="search" onSubmitEditing={go} />
            <Field label={t('asearch.address')} value={address} onChangeText={setAddress} placeholder={t('asearch.addressPh')} autoCorrect={false} returnKeyType="search" onSubmitEditing={go} />
            <Field label={t('asearch.age')} value={age} onChangeText={(x) => setAge(x.replace(/\D/g, '').slice(0, 3))} placeholder={t('asearch.agePh')} keyboardType="number-pad" returnKeyType="search" onSubmitEditing={go} />
          </>
        )}
        {hint ? <AppText variant="footnote" color={colors.danger}>{hint}</AppText> : null}
        <Button block label={t('asearch.go')} icon={<Icon name="search" size={20} color={colors.textOnAccent} />} disabled={q.isPending || !mid} onPress={go} />
      </View>

      {q.isError ? <AppText variant="callout" color={colors.danger} align="center" style={s.msg}>{loadErrorText(t, q.error)}</AppText> : null}
      {q.data ? (
        <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
          <AppText variant="callout" weight="bold" color={colors.textSecondary} style={s.pad}>
            {q.data.items.length ? t('asearch.count', { n: q.data.items.length }) : t('asearch.none')}
          </AppText>
          {q.data.more ? <AppText variant="footnote" color={colors.textSecondary} style={s.pad}>{t('asearch.more')}</AppText> : null}
          {q.data.items.map((v, i, all) => {
            const tone = group[v.group ?? 'none'];
            // spec phones-meetings-search A8: close spellings follow a "Did you mean" line
            const firstClose = v.close && !all[i - 1]?.close;
            return (
              <View key={v.id} style={{ gap: spacing.sm }}>
              {firstClose ? <AppText variant="callout" weight="bold" color={colors.textSecondary} style={s.pad}>{t('common.didYouMean')}</AppText> : null}
              <Pressable accessibilityRole={volunteer ? 'text' : 'button'} accessibilityLabel={`${v.name}, EPIC ${v.epic}, ${t('asearch.line', { booth: v.booth, house: v.house || '—' })}`}
                disabled={volunteer} onPress={volunteer ? undefined : () => open(v)} style={({ pressed }) => [s.card, { backgroundColor: tone.card, borderColor: tone.strong }, pressed && !volunteer && { opacity: 0.8 }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText variant="headline">{v.name}</AppText>
                  {v.relative ? <AppText variant="footnote" color={colors.textSecondary}>{`${relText(t, v.relation)} ${v.relative}`}</AppText> : null}
                  <AppText variant="footnote" weight="semibold">{`EPIC ${v.epic} · ${v.age} · ${t(`voters.g.${v.gender}`)}`}</AppText>
                  <AppText variant="footnote" color={colors.textSecondary}>{[t('asearch.line', { booth: v.booth, house: v.house || '—' }), v.village].filter(Boolean).join(' · ')}</AppText>
                </View>
                {volunteer ? null : <Icon name="chevron-forward" size={20} color={colors.textSecondary} />}
              </Pressable>
              </View>
            );
          })}
        </View>
      ) : null}
    </Screen>
  );
}

const s = themed(() => StyleSheet.create({
  form: { paddingHorizontal: spacing.lg, gap: spacing.md, marginTop: spacing.sm },
  pad: { paddingHorizontal: spacing.lg },
  msg: { padding: spacing.lg },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginHorizontal: spacing.lg, padding: spacing.md, borderRadius: 16, borderWidth: 2, borderColor: easy.tileBorder },
}));
