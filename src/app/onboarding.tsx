import * as Location from 'expo-location';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ColorScreen } from '@/components/color-screen';
import { StatePicker } from '@/components/state-picker';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Dots } from '@/components/ui/dots';
import { Pill } from '@/components/ui/pill';
import { ThemedTextInput } from '@/components/ui/text-input';
import { matchState } from '@/constants/states';
import { onBlock, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { supabase } from '@/lib/supabase';

function validateUsername(name: string): string | null {
  if (name.length < 3) return 'Username must be at least 3 characters.';
  if (name.length > 20) return 'Username must be 20 characters or fewer.';
  if (!/^[a-zA-Z0-9_]+$/.test(name)) return 'Use only letters, numbers, and underscores.';
  return null;
}

const BLOCK = Palette.navy;
const ON_BLOCK = onBlock(BLOCK);

export default function OnboardingScreen() {
  const { completeOnboarding, signOut } = useAuth();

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
        setLocationNote("No location access, so pick your state from the list.");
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
        setLocationNote(`Looks like you're in ${matched}. Change it if that's wrong.`);
      } else {
        setLocationNote("Couldn't tell which state you're in, so pick it from the list.");
      }
    } catch {
      setLocationNote("Couldn't read your location, so pick your state from the list.");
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
      setError('Choose your state.');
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
      setError('That username is taken. Try another.');
      return;
    }
    const result = await completeOnboarding(trimmed, state);
    setSaving(false);
    if (result.error) setError(result.error);
    // On success, the root auth guard redirects into the app.
  };

  return (
    <ColorScreen
      block={BLOCK}
      hero={
        <>
          <View style={styles.topRow}>
            <Pill label="Step 2 of 2" color={Palette.cream} textColor={Palette.ink} />
            <Pressable
              onPress={signOut}
              hitSlop={12}
              accessibilityRole="button"
              style={styles.signOut}>
              <ThemedText type="smallBold" style={{ color: ON_BLOCK }}>
                Sign out
              </ThemedText>
            </Pressable>
          </View>
          <Dots total={2} filled={2} color={ON_BLOCK} label="Step 2 of 2" />
          <ThemedText type="title" style={{ color: ON_BLOCK }}>
            Pick a name.{'\n'}Rep your state.
          </ThemedText>
          <ThemedText style={{ color: ON_BLOCK }}>
            Your state is your team: every streak you build pushes it up the leaderboard.
          </ThemedText>
        </>
      }>
      <View style={styles.field}>
        <ThemedText type="smallBold">Username</ThemedText>
        <ThemedTextInput
          placeholder="e.g. snapking"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          maxLength={20}
          value={username}
          onChangeText={setUsername}
        />
        <ThemedText type="small" themeColor="textSecondary">
          3 to 20 letters, numbers or underscores.
        </ThemedText>
      </View>

      <View style={styles.field}>
        <ThemedText type="smallBold">State</ThemedText>
        <StatePicker value={state} onChange={setState} />
        <Button
          label="Use my location"
          icon="locate"
          variant="secondary"
          onPress={detectLocation}
          loading={detecting}
        />
        {locationNote && (
          <ThemedText type="small" themeColor="textSecondary">
            {locationNote}
          </ThemedText>
        )}
      </View>

      {error && (
        <ThemedText type="small" themeColor="miss" accessibilityRole="alert">
          {error}
        </ThemedText>
      )}

      <Button label="Start playing" onPress={onSubmit} loading={saving} />
    </ColorScreen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  signOut: { minHeight: 44, justifyContent: 'center' },
  field: { gap: Spacing.two },
});
