import * as Location from 'expo-location';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StatePicker } from '@/components/state-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { ThemedTextInput } from '@/components/ui/text-input';
import { matchState } from '@/constants/states';
import { Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { supabase } from '@/lib/supabase';

function validateUsername(name: string): string | null {
  if (name.length < 3) return 'Username must be at least 3 characters.';
  if (name.length > 20) return 'Username must be 20 characters or fewer.';
  if (!/^[a-zA-Z0-9_]+$/.test(name)) return 'Use only letters, numbers, and underscores.';
  return null;
}

export default function OnboardingScreen() {
  const { completeOnboarding, signOut } = useAuth();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];

  const [username, setUsername] = useState('');
  const [state, setState] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const detectLocation = async () => {
    setError(null);
    setLocationNote(null);
    setDetecting(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationNote('Location permission denied — pick your state manually below.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      const [place] = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
      const matched = matchState(place?.region ?? place?.subregion);
      if (matched) {
        setState(matched);
        setLocationNote(`Detected: ${matched}. Change it below if that's not right.`);
      } else {
        setLocationNote("Couldn't match your state automatically — pick it manually below.");
      }
    } catch {
      setLocationNote("Couldn't read your location — pick your state manually below.");
    } finally {
      setDetecting(false);
    }
  };

  const onSubmit = async () => {
    setError(null);
    const trimmed = username.trim();
    const usernameError = validateUsername(trimmed);
    if (usernameError) {
      setError(usernameError);
      return;
    }
    if (!state) {
      setError('Please choose your state.');
      return;
    }

    setSaving(true);
    // Friendly pre-check before the database unique constraint kicks in. Profiles are
    // private, so the server answers "is this name free?" rather than us reading the table.
    const { data: available } = await supabase.rpc('is_username_available', {
      p_username: trimmed,
    });
    if (available === false) {
      setSaving(false);
      setError('That username is taken — try another.');
      return;
    }
    const result = await completeOnboarding(trimmed, state);
    setSaving(false);
    if (result.error) setError(result.error);
    // On success, the root auth guard redirects into the app.
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="subtitle">Set up your profile</ThemedText>
        <ThemedText themeColor="textSecondary">
          Pick a username and confirm your state — this decides your leaderboard.
        </ThemedText>

        <View style={styles.field}>
          <ThemedText type="smallBold">Username</ThemedText>
          <ThemedTextInput
            placeholder="e.g. snapking"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={20}
            value={username}
            onChangeText={setUsername}
          />
        </View>

        <View style={styles.field}>
          <ThemedText type="smallBold">State</ThemedText>
          <Pressable onPress={detectLocation} disabled={detecting} style={styles.detectRow}>
            {detecting ? (
              <ActivityIndicator color={colors.tint} />
            ) : (
              <ThemedText style={{ color: colors.tint }}>📍 Detect my location</ThemedText>
            )}
          </Pressable>
          <StatePicker value={state} onChange={setState} />
          {locationNote && (
            <ThemedText type="small" themeColor="textSecondary">
              {locationNote}
            </ThemedText>
          )}
        </View>

        {error && (
          <ThemedText type="small" style={styles.error}>
            {error}
          </ThemedText>
        )}

        <View style={styles.actions}>
          <Button label="Continue" onPress={onSubmit} loading={saving} />
          <Button label="Sign out" variant="secondary" onPress={signOut} />
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, padding: Spacing.four, gap: Spacing.three, justifyContent: 'center' },
  field: { gap: Spacing.two },
  detectRow: { paddingVertical: Spacing.one },
  error: { color: '#DC2626' },
  actions: { gap: Spacing.two, marginTop: Spacing.two },
});
