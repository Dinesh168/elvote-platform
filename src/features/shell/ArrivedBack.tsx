/**
 * spec dec06-fixes I8: Tasks, Team, Map and Settings are bottom-bar pages with no Back. When one is opened from another
 * page (side menu, a dashboard button, a notification) a Back link appears above the top bar and returns there.
 */
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BackLink } from '@/design/components/Screen';
import { spacing } from '@/design/tokens';
import { goBack, useCameFromPage } from './navHistory';

export function ArrivedBack() {
  const { t } = useTranslation();
  if (!useCameFromPage()) return null;
  return (
    <View style={s.row}>
      <BackLink label={t('common.back')} onPress={goBack} />
    </View>
  );
}

const s = StyleSheet.create({ row: { paddingHorizontal: spacing.sm, paddingTop: spacing.xs } });
