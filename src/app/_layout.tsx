import {
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/bricolage-grotesque';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { ActivityIndicator, useColorScheme, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { initNotifications } from '@/lib/notifications';

// Keep the splash screen up until the headline font has loaded, so nothing flashes in
// the system font first.
SplashScreen.preventAutoHideAsync().catch(() => {});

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
        <ActivityIndicator color={colors.tintText} />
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

// The navigator paints its own background behind screens and during transitions. Without
// these, it stays the stock white or black and flashes between the cream or navy screens.
function navigationTheme(scheme: 'light' | 'dark') {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const colors = Colors[scheme];
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.tintText,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
      notification: colors.miss,
    },
  };
}

export default function RootLayout() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';

  // Set the notification handler + Android channel once, up front. Scheduling the
  // actual reminder (and asking permission) happens when the user opts in on Profile.
  useEffect(() => {
    initNotifications().catch(() => {});
  }, []);

  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });
  const fontsSettled = fontsLoaded || !!fontError;
  useEffect(() => {
    if (fontsSettled) SplashScreen.hideAsync().catch(() => {});
  }, [fontsSettled]);
  // If the font fails to load, carry on with the system font rather than a blank screen.
  if (!fontsSettled) return null;

  return (
    <AuthProvider>
      <ThemeProvider value={navigationTheme(scheme)}>
        <RootNavigator />
      </ThemeProvider>
    </AuthProvider>
  );
}
