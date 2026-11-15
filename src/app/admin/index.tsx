import { router, Stack } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Chip, Row, Screen } from '@/components/ui';
import { useAppState } from '@/data/store';
import { formatLocalDateTime } from '@/domain/time';
import { colors, spacing } from '@/theme';

const SHOW_ORDER = ['sf1', 'sf2', 'final'] as const;

export default function AdminScreen() {
  const { t } = useTranslation();
  const { shows } = useAppState();

  return (
    <Screen>
      <Stack.Screen options={{ title: t('admin.title') }} />
      {SHOW_ORDER.map((id) => (
        <Row
          key={id}
          onPress={() => router.push({ pathname: '/admin/[show]', params: { show: id } })}
          trailing={
            <View style={styles.trailing}>
              <Chip
                label={shows[id].resultsPublished ? t('admin.published') : t('admin.draft')}
                color={shows[id].resultsPublished ? colors.primary : colors.textMuted}
              />
              <ChevronRight size={20} color={colors.textMuted} />
            </View>
          }>
          <AppText style={styles.name}>{t(`shows.${id}`)}</AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {formatLocalDateTime(shows[id].locksAt)}
          </AppText>
        </Row>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  trailing: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { fontWeight: '600' },
});
