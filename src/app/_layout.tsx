import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, useColorScheme, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { initNotifications } from '@/lib/notifications';

function RootNavigator() {
  const { session, isOnboarded, isLoading } = useAuth();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];

  // Hold on a spinner until we know whether there's a session (and, if so, whether
  // the profile is loaded). Mounting the navigator only after this avoids redirecting
  // before it's ready.
  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.tint} />
      </View>
    );
  }

  const signedIn = !!session;

  // Declarative auth gating. Exactly one group is reachable at a time, so Expo Router
  // redirects to the first accessible screen whenever the guards change (sign in/out,
  // finishing onboarding). No manual router.replace — that fired before the navigator
  // was mounted and left new users stranded on the tabs.
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Not signed in → only the auth screens (sign-in is the anchor). */}
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
      </Stack.Protected>

      {/* Signed in but no profile yet → force onboarding. */}
      <Stack.Protected guard={signedIn && !isOnboarded}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>

      {/* Signed in and onboarded → the app. */}
      <Stack.Protected guard={signedIn && isOnboarded}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="camera" options={{ animation: 'slide_from_bottom' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();

  // Set the notification handler + Android channel once, up front. Scheduling the
  // actual reminder (and asking permission) happens when the user opts in on Profile.
  useEffect(() => {
    initNotifications().catch(() => {});
  }, []);

  return (
    <AuthProvider>
      <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
        <RootNavigator />
      </ThemeProvider>
    </AuthProvider>
  );
}
