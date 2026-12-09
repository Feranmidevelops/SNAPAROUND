import { Link, useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ColorScreen } from '@/components/color-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Dots } from '@/components/ui/dots';
import { IconTile } from '@/components/ui/icon-tile';
import { Pill } from '@/components/ui/pill';
import { ThemedTextInput } from '@/components/ui/text-input';
import { onBlock, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useAnnouncedError } from '@/hooks/use-announced-error';
import { isSupabaseConfigured } from '@/lib/supabase';

const BLOCK = Palette.sage;
const ON_BLOCK = onBlock(BLOCK);

export default function SignUpScreen() {
  const { signUp } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useAnnouncedError();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const onSubmit = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter an email and a password.');
      return;
    }
    if (password.length < 6) {
      setError('Your password needs at least 6 characters.');
      return;
    }
    setLoading(true);
    const result = await signUp(email.trim(), password);
    setLoading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.needsConfirmation) setSentTo(email.trim());
    // Otherwise the root auth guard moves you to onboarding automatically.
  };

  return (
    <ColorScreen
      block={BLOCK}
      hero={
        <>
          <View style={styles.stepRow}>
            <Pill label="Step 1 of 2" color={Palette.ink} textColor={Palette.cream} />
            <Dots total={2} filled={1} color={ON_BLOCK} label="Step 1 of 2" />
          </View>
          <IconTile icon="camera" size={72} style={styles.tile} />
          <ThemedText type="title" style={{ color: ON_BLOCK }}>
            One prompt a day.{'\n'}Three tries to snap it.
          </ThemedText>
          <ThemedText style={{ color: ON_BLOCK }}>
            Make an account to start your streak and put your state on the board.
          </ThemedText>
        </>
      }>
      {sentTo ? (
        <>
          <IconTile icon="mail-unread" color={Palette.teal} size={56} />
          <ThemedText type="subtitle">Check your email</ThemedText>
          <ThemedText themeColor="textSecondary">
            We sent a link to {sentTo}. Open it on this phone to confirm your address, then come
            back and sign in.
          </ThemedText>
          <Button label="Go to sign in" onPress={() => router.replace('/sign-in')} />
        </>
      ) : (
        <>
          <ThemedText type="subtitle">Create your account</ThemedText>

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
            hint="At least 6 characters."
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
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

          <Button label="Create account" onPress={onSubmit} loading={loading} />

          <View style={styles.footerRow}>
            <ThemedText type="small" themeColor="textSecondary">
              Already have an account?
            </ThemedText>
            <Link href="/sign-in" replace asChild>
              <Pressable hitSlop={12} style={styles.footerLink}>
                <ThemedText type="smallBold" themeColor="tintText">
                  Sign in
                </ThemedText>
              </Pressable>
            </Link>
          </View>
        </>
      )}
    </ColorScreen>
  );
}

const styles = StyleSheet.create({
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tile: { marginTop: Spacing.three, transform: [{ rotate: '-6deg' }] },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.one,
  },
  footerLink: { minHeight: 44, justifyContent: 'center' },
});
