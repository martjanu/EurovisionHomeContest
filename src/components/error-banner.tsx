import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dismissError, useAppState } from '@/data/store';
import { colors, radius, spacing } from '@/theme';

import { AppText } from './ui';

/** Shows the last failed action on top of any screen until it is dismissed. */
export function ErrorBanner() {
  const { t } = useTranslation();
  const { error } = useAppState();
  const insets = useSafeAreaInsets();
  if (!error) return null;

  return (
    <Pressable
      accessibilityRole="alert"
      accessibilityLabel={`${error}. ${t('common.dismiss')}`}
      onPress={dismissError}
      style={[styles.banner, { top: insets.top + spacing.sm }]}>
      <AppText variant="caption" color={colors.text} style={styles.text}>
        {error}
      </AppText>
      <X size={18} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.secondary,
    backgroundColor: colors.card,
  },
  text: { flex: 1 },
});
