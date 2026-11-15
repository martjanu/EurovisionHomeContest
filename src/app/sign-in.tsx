import { ArrowRight, LogIn, Trophy } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Button, Notice, TextField } from '@/components/ui';
import { signIn, signInWithGoogle, useAppState } from '@/data/store';
import { colors, spacing } from '@/theme';

export default function SignInScreen() {
  const { t } = useTranslation();
  const { backend } = useAppState();
  const [name, setName] = useState('');
  const [error, setError] = useState(false);

  function submit() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(true);
      return;
    }
    signIn(trimmed);
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.hero}>
        <View style={styles.logo}>
          <Trophy size={32} color={colors.onPrimary} />
        </View>
        <AppText variant="heading">{t('signIn.title')}</AppText>
        <AppText color={colors.textMuted}>{t('signIn.subtitle')}</AppText>
      </View>

      <View style={styles.form}>
        {backend === 'supabase' ? (
          <>
            <Button label={t('signIn.google')} icon={LogIn} onPress={signInWithGoogle} />
            <AppText variant="caption" color={colors.textMuted} style={styles.or}>
              {t('signIn.or')}
            </AppText>
          </>
        ) : null}
        <TextField
          value={name}
          onChangeText={(text) => {
            setName(text);
            setError(false);
          }}
          onSubmitEditing={submit}
          placeholder={t('signIn.namePlaceholder')}
          autoCapitalize="words"
          returnKeyType="done"
          maxLength={24}
        />
        {error ? <Notice tone="error">{t('signIn.nameRequired')}</Notice> : null}
        <Button
          label={backend === 'demo' ? t('signIn.continueDemo') : t('signIn.continueGuest')}
          icon={ArrowRight}
          variant={backend === 'demo' ? 'primary' : 'outline'}
          onPress={submit}
        />
        <Notice>{backend === 'demo' ? t('signIn.providersNote') : t('signIn.guestNote')}</Notice>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.xl,
    justifyContent: 'center',
    gap: spacing.xl,
  },
  hero: { gap: spacing.sm },
  logo: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  form: { gap: spacing.md },
  or: { textAlign: 'center' },
});
