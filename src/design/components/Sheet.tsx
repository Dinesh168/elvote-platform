import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useWide } from '../layout';
import { web } from '../tokens';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing } from '../tokens';
import { AppText } from './AppText';
import { Group, Row } from './Group';
import { Icon } from './Icon';
import { sheetBodyMax } from '../sheetSize';

/** spec admin-booths AB20: what a sheet's rows may use, so a list inside can size itself to the screen. */
export interface SheetBody { bodyMax: number; scrollTop: () => void }
const SheetBodyContext = createContext<SheetBody | null>(null);
/** The sheet this component sits in (null outside a sheet). */
export const useSheetBody = () => useContext(SheetBodyContext);

/** Phone keyboard height (0 when closed; always 0 on web). */
function useKeyboardHeight(on: boolean) {
  const [h, setH] = useState(0);
  useEffect(() => {
    if (!on || Platform.OS === 'web') return;
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setH(e.endCoordinates.height));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setH(0));
    return () => { show.remove(); hide.remove(); };
  }, [on]);
  return h;
}

/**
 * iOS sheet: grabber, centred title, Done. spec admin-fixes-r1 O1: the rows scroll when they are taller than the screen
 * (title and Done stay put). Pass `scroll={false}` when the content has its own scrolling list.
 * spec admin-booths AB20: `bottom` is a fixed bar under the rows (e.g. Save) that never scrolls away; such a sheet may use
 * the whole screen height, and the bar hides while the phone keyboard is open.
 */
export function Sheet({ visible, title, onClose, children, footer, scroll = true, bottom }: { visible: boolean; title: string; onClose: () => void; children: ReactNode; footer?: string; scroll?: boolean; bottom?: ReactNode }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const { height } = useWindowDimensions();
  const hasBar = bottom != null && bottom !== false;
  const keyboard = useKeyboardHeight(visible && hasBar && !wide);
  const [barH, setBarH] = useState(94);
  const bodyMax = sheetBodyMax({ height, wide, top: insets.top, bottom: insets.bottom, bar: hasBar ? barH : undefined, keyboard });
  const scrollRef = useRef<{ scrollTo: (o: { y: number; animated?: boolean }) => void } | null>(null);
  const ctx = useMemo<SheetBody>(() => ({ bodyMax, scrollTop: () => scrollRef.current?.scrollTo({ y: 0, animated: true }) }), [bodyMax]);
  const body = (
    <Group style={{ marginTop: 0 }} footer={footer}>
      {children}
    </Group>
  );
  const rows = (
    <SheetBodyContext.Provider value={ctx}>
      {scroll ? (
        <ScrollView ref={scrollRef as never} testID="sheet-scroll" style={{ maxHeight: bodyMax }} keyboardShouldPersistTaps="handled" nestedScrollEnabled showsVerticalScrollIndicator>
          {body}
        </ScrollView>
      ) : body}
    </SheetBodyContext.Provider>
  );
  const bar = hasBar && keyboard === 0 ? (
    <View style={[s.bar, wide && s.barWide]} onLayout={(e) => setBarH(Math.ceil(e.nativeEvent.layout.height))}>{bottom}</View>
  ) : null;
  useEffect(() => {
    if (!wide || !visible || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [wide, visible, onClose]);
  // react-native-web's Modal wraps the content in its own role="dialog" with no name (axe: aria-dialog-name): give it ours.
  useEffect(() => {
    if (!visible || typeof document === 'undefined') return;
    // The Modal mounts its content after the open animation starts, so try a few times.
    const name = () => document.querySelectorAll('[role="dialog"]:not([aria-label])').forEach((el) => el.setAttribute('aria-label', title));
    const ids = [0, 100, 300, 800].map((ms) => setTimeout(name, ms));
    return () => ids.forEach(clearTimeout);
  }, [visible, title]);
  if (wide)
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <View style={s.center}>
          <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={t('common.done')} onPress={onClose} />
          <View style={s.dialog} accessibilityViewIsModal aria-modal role="dialog" aria-label={title}>
            <View style={s.dHead}>
              <AppText variant="title2" accessibilityRole="header">{title}</AppText>
              <Pressable accessibilityRole="button" accessibilityLabel={t('common.done')} onPress={onClose} style={s.close}>
                <Icon name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            {rows}
            {bar}
          </View>
        </View>
      </Modal>
    );
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      {/* spec states-keyboard V1: a sheet with a text box moves up with the keyboard. */}
      <KeyboardAvoidingView behavior="padding" enabled={Platform.OS !== 'web'} style={s.overlay}>
        <Pressable style={s.flex} accessibilityRole="button" accessibilityLabel={t('common.done')} onPress={onClose} />
        <View style={[s.sheet, { paddingBottom: hasBar ? (keyboard > 0 ? spacing.sm : insets.bottom + spacing.sm) : insets.bottom + spacing.xxl }]} accessibilityViewIsModal>
          <View style={s.grabber} />
          <View style={s.head}>
            <AppText variant="headline" accessibilityRole="header">
              {title}
            </AppText>
            <Pressable accessibilityRole="button" onPress={onClose} style={s.done} hitSlop={8}>
              <AppText variant="headline" color={colors.accent}>
                {t('common.done')}
              </AppText>
            </Pressable>
          </View>
          {rows}
          {bar}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** A selectable sheet row with an indigo ✓ on the chosen one. */
export function ChoiceRow({ title, subtitle, selected, onPress, last }: { title: string; subtitle?: string; selected: boolean; onPress: () => void; last?: boolean }) {
  return (
    <Row
      title={title}
      subtitle={subtitle}
      onPress={onPress}
      last={last}
      a11yLabel={[title, subtitle, selected ? '✓' : ''].filter(Boolean).join(', ')}
      trailing={selected ? <Icon name="checkmark" size={22} color={colors.accent} /> : null}
    />
  );
}

const s = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
  dialog: { width: '100%', maxWidth: 480, maxHeight: '85%', backgroundColor: colors.bg, borderRadius: radius.lg + 4, paddingBottom: spacing.lg, borderWidth: 1, borderColor: web.border, overflow: 'hidden' },
  dHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl, paddingVertical: spacing.lg },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  flex: { flex: 1 },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingTop: 6 },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: colors.grabber },
  head: { height: 52, alignItems: 'center', justifyContent: 'center' },
  done: { position: 'absolute', right: spacing.lg, height: 44, justifyContent: 'center' },
  bar: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator, backgroundColor: colors.bg },
  barWide: { paddingHorizontal: spacing.xl },
});
