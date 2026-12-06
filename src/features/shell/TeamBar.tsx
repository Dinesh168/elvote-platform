/**
 * Top of every main tab on phones (spec usability-r2 H1, easy-redesign O1/V5): a clearly visible ☰ button (grey
 * square, so it shows even before the icon font paints), the person (spec candidate-first: admin's own name / the team's
 * candidate, photo) with the party small underneath, the speaker (spoken help, when the
 * super-admin turned it on), the 🔔 notifications bell (spec notifications N2) and the language pill. Status (sync) on the right.
 */
import * as Speech from 'expo-speech';
import { useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, Icon, LangPill } from '@/design/components';
import { themed } from '@/design/theme';
import { colors, easy, spacing } from '@/design/tokens';
import { fileUrl, useFeature } from '@/features/session/customer';
import { useActiveMembership, useSession } from '@/stores/session';
import { Bell } from '@/features/notifications/Bell';
import { SideMenu } from './SideMenu';
import { identity } from './identity';

const VOICE: Record<string, string> = { en: 'en-IN', hi: 'hi-IN', pa: 'pa-IN' };

export function TeamBar({ trailing, say }: { trailing?: ReactNode; say?: string }) {
  const m = useActiveMembership();
  const userName = useSession((st) => st.me?.user.name);
  // spec candidate-first A2 / V1: admin → own name; volunteer → the team's candidate; party small underneath (once).
  const who = m ? identity(m.role, m, userName) : { title: 'ElVote', party: null, photo: null, initials: 'E' };
  const name = who.title;
  const photo = fileUrl(who.photo);
  const logo = photo ?? fileUrl(m?.look?.logoUrl);
  const tint = m?.look?.colour || colors.accent;
  const { t, i18n } = useTranslation();
  const bellOn = useFeature('bell');
  const langOn = useFeature('langSwitch');
  const [menu, setMenu] = useState(false);
  const voiceOn = useFeature('voice');
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => { void Speech.stop(); }, []);
  const speak = () => {
    if (!say) return;
    if (speaking) { void Speech.stop(); setSpeaking(false); return; }
    setSpeaking(true);
    Speech.speak(say, { language: VOICE[i18n.language] ?? 'en-IN', rate: 0.9, onDone: () => setSpeaking(false), onStopped: () => setSpeaking(false), onError: () => setSpeaking(false) });
  };
  return (
    <View style={s.bar}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('side.open')} onPress={() => setMenu(true)} hitSlop={4} style={({ pressed }) => [s.menu, pressed && { opacity: 0.7 }]}>
        <Icon name="menu" size={26} color={colors.text} />
      </Pressable>
      <SideMenu open={menu} onClose={() => setMenu(false)} />
      <View style={s.team} accessible accessibilityLabel={[name, who.party].filter(Boolean).join(', ')}>
        {logo ? (
          <Image source={{ uri: logo }} style={[s.logo, photo ? null : s.logoSquare]} />
        ) : (
          <View style={[s.logo, { backgroundColor: tint }]}>
            <AppText variant="footnote" weight="bold" color={colors.textOnAccent}>{who.initials}</AppText>
          </View>
        )}
        <View style={s.name}>
          <AppText variant="headline" weight="bold" numberOfLines={1}>{name}</AppText>
          {who.party ? <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>{who.party}</AppText> : null}
        </View>
      </View>
      <View style={s.right}>
        {voiceOn && say ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('easy.listen')} accessibilityState={{ selected: speaking }} onPress={speak} hitSlop={4}
            style={({ pressed }) => [s.menu, speaking && { backgroundColor: easy.active }, pressed && { opacity: 0.7 }]}>
            <Icon name={speaking ? 'stop' : 'volume-high'} size={24} color={speaking ? colors.textOnAccent : easy.active} />
          </Pressable>
        ) : null}
        {/* spec feature-switches F1: bell and language switch can be turned off by the super-admin */}
        {bellOn ? <Bell /> : null}
        {langOn ? <LangPill /> : null}
        {trailing}
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  bar: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.md, paddingRight: spacing.md, gap: spacing.sm },
  menu: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill },
  team: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  logo: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logoSquare: { borderRadius: 9 },
  name: { flex: 1, minWidth: 0 },
  right: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
}));
