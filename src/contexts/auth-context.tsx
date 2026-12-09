import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { disableDailyReminder } from '@/lib/notifications';
import { supabase } from '@/lib/supabase';

export type Profile = {
  id: string;
  username: string;
  state: string;
  created_at: string;
  updated_at: string;
};

type AuthResult = { error?: string; needsConfirmation?: boolean };

type AuthContextValue = {
  session: Session | null;
  profile: Profile | null;
  /** True until we know whether the user is signed in AND (if so) their profile is loaded. */
  isLoading: boolean;
  /** Signed in with a completed profile (username + state chosen). */
  isOnboarded: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  /** Deletes the player's account and everything in it for good, then signs out. */
  deleteAccount: () => Promise<AuthResult>;
  completeOnboarding: (username: string, state: string) => Promise<AuthResult>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) {
    console.warn('[auth] failed to load profile:', error.message);
    return null;
  }
  return (data as Profile) ?? null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialized, setInitialized] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  // Which user `profile` was fetched for. Until it matches the signed-in user, we don't
  // know yet whether they've onboarded, so the app keeps waiting rather than guessing.
  const [profileFor, setProfileFor] = useState<string | null>(null);

  // Subscribe to auth state. This fires INITIAL_SESSION on mount with the persisted
  // session (or null), which is what flips `initialized` to true.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setInitialized(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // (Re)load the profile whenever the signed-in user changes. Kept out of the
  // onAuthStateChange callback on purpose — awaiting Supabase calls inside that
  // callback can deadlock.
  const userId = session?.user?.id ?? null;
  useEffect(() => {
    if (!initialized) return;
    if (!userId) {
      setProfile(null);
      setProfileFor(null);
      return;
    }
    let active = true;
    fetchProfile(userId)
      .then((p) => {
        if (active) setProfile(p);
      })
      .catch(() => {
        if (active) setProfile(null);
      })
      .finally(() => {
        if (active) setProfileFor(userId);
      });
    return () => {
      active = false;
    };
  }, [userId, initialized]);

  const value = useMemo<AuthContextValue>(() => {
    const refreshProfile = async () => {
      if (userId) setProfile(await fetchProfile(userId));
    };

    return {
      session,
      profile,
      // Checked during render, not after an effect: the moment someone signs in, their
      // profile is still unknown. Treating that frame as "not onboarded" briefly sent
      // returning players towards onboarding and made the router warn about it.
      isLoading: !initialized || (userId !== null && profileFor !== userId),
      isOnboarded: Boolean(profile?.username && profile?.state),
      async signIn(email, password) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        return error ? { error: error.message } : {};
      },
      async signUp(email, password) {
        // The confirmation email's link opens the app on the sign-in screen: snaparound://
        // in a real build, or exp://<your PC>:8081/--/ in Expo Go. Supabase only follows it
        // if it's on the project's Redirect URLs list; otherwise it falls back to the Site URL.
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: Linking.createURL('/sign-in') },
        });
        if (error) return { error: error.message };
        // When email confirmation is ON, no session is returned yet.
        return { needsConfirmation: !data.session };
      },
      async signOut() {
        await supabase.auth.signOut();
      },
      async deleteAccount() {
        const { error } = await supabase.rpc('delete_my_account');
        if (error) {
          // P0001 = our own message, written for players ("Please sign in again.").
          if (error.code === 'P0001') return { error: error.message };
          return { error: "Couldn't delete your account. Check your connection and try again." };
        }
        // The login is gone, so only clear this phone's session: asking the server to sign
        // out a deleted account would fail. Stop this phone's daily reminder too.
        await disableDailyReminder().catch(() => {});
        await supabase.auth.signOut({ scope: 'local' });
        return {};
      },
      async completeOnboarding(username, state) {
        const user = session?.user;
        if (!user) return { error: 'You are not signed in.' };
        const { error } = await supabase
          .from('profiles')
          .insert({ id: user.id, username, state });
        if (error) {
          // 23505 = unique violation (name taken, any case); 23514 = failed a CHECK rule.
          if (error.code === '23505') return { error: 'That username is taken — try another.' };
          if (error.code === '23514') return { error: 'Please check your username and state, then try again.' };
          return { error: error.message };
        }
        await refreshProfile();
        return {};
      },
      refreshProfile,
    };
  }, [session, profile, initialized, profileFor, userId]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
