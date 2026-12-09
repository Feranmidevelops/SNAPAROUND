import { Link } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ColorScreen } from '@/components/color-screen';
import { SnapStack } from '@/components/snap-stack';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { IconTile } from '@/components/ui/icon-tile';
import { ThemedTextInput } from '@/components/ui/text-input';
import { DisplayFont, onBlock, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useAnnouncedError } from '@/hooks/use-announced-error';
import { isSupabaseConfigured } from '@/lib/supabase';

const BLOCK = Palette.orange;
const ON_BLOCK = onBlock(BLOCK);

export default function SignInScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useAnnouncedError();
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const onSubmit = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setLoading(true);
    const result = await signIn(email.trim(), password);
    setLoading(false);
    if (result.error) setError(result.error);
    // On success, the root auth guard redirects automatically.
  };

  return (
    <ColorScreen
      block={BLOCK}
      hero={
        <>
          <View style={styles.brandRow}>
            <IconTile icon="aperture" size={40} />
            <Text style={[styles.wordmark, { color: ON_BLOCK }]}>SNAPAROUND</Text>
          </View>
          <SnapStack />
          <ThemedText type="title" style={{ color: ON_BLOCK }}>
            Find it. Snap it.{'\n'}Keep the streak.
          </ThemedText>
        </>
      }>
      <ThemedText type="subtitle">Sign in</ThemedText>

      {!isSupabaseConfigured && (
        <ThemedText type="small" themeColor="warning">
          The app can't reach its server yet. Add the Supabase keys to .env (see
          supabase/README.md).
        </ThemedText>
      )}

      <ThemedTextInput
        label="Email"
        placeholder="you@example.com"
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        value={email}
        onChangeText={setEmail}
      />
      <ThemedTextInput
        ref={passwordRef}
        label="Password"
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={onSubmit}
        value={password}
        onChangeText={setPassword}
      />

      {error && (
        <ThemedText type="small" themeColor="miss" accessibilityRole="alert">
          {error}
        </ThemedText>
      )}

      <Button label="Sign in" onPress={onSubmit} loading={loading} />

      <View style={styles.footerRow}>
        <ThemedText type="small" themeColor="textSecondary">
          New here?
        </ThemedText>
        <Link href="/sign-up" replace asChild>
          <Pressable hitSlop={12} style={styles.footerLink}>
            <ThemedText type="smallBold" themeColor="tintText">
              Create an account
            </ThemedText>
          </Pressable>
        </Link>
      </View>
    </ColorScreen>
  );
}

const styles = StyleSheet.create({
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  wordmark: { fontFamily: DisplayFont.heavy, fontSize: 20, letterSpacing: 0.5 },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.one,
  },
  footerLink: { minHeight: 44, justifyContent: 'center' },
});
