import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { ErrorBanner } from '@/components/error-banner';
import { hydrate, useAppState } from '@/data/store';
import { useLanguage } from '@/hooks/use-language';
import i18n from '@/i18n';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync();

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.background,
    border: colors.line,
    text: colors.text,
    primary: colors.primary,
  },
};

export default function RootLayout() {
  const { hydrated, me } = useAppState();
  const language = useLanguage();

  useEffect(() => {
    hydrate();
  }, []);

  useEffect(() => {
    if (hydrated) SplashScreen.hideAsync();
  }, [hydrated]);

  useEffect(() => {
    i18n.changeLanguage(language);
  }, [language]);

  if (!hydrated) return null;

  const signedIn = me !== null;

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="predict/[show]" />
          <Stack.Screen name="player/[id]" />
          <Stack.Screen name="rooms/new" />
          <Stack.Screen name="rooms/join" />
          <Stack.Screen name="rooms/[id]" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && me.isAdmin}>
          <Stack.Screen name="admin/index" />
          <Stack.Screen name="admin/[show]" />
        </Stack.Protected>
      </Stack>
      <ErrorBanner />
    </ThemeProvider>
  );
}
