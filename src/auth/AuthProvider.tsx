import type { Session, User } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Linking from 'expo-linking';
import { useSQLiteContext } from 'expo-sqlite';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { getKv, setKv } from '../db/repo';
import { deleteCloudFiles } from '../sync/cloud';
import { getGoogleIdToken, nativeGoogleSignIn, signOutOfGoogle } from './google';
import { parseAuthRedirect } from './redirect';
import { authConfigured, supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

export type OAuthProvider = 'apple' | 'google';

interface AuthContextValue {
  /** False when no Supabase project is configured: accounts are hidden entirely. */
  configured: boolean;
  session: Session | null;
  user: User | null;
  /** The user has passed the welcome screen (signed in or chose to continue without an account). */
  onboarded: boolean;
  /** Signed out of an account on this phone: open on the log-in screen rather than setup. */
  returning: boolean;
  finishOnboarding: () => Promise<void>;
  signInWithApple: () => Promise<boolean>;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  /** Returns true when the account still needs its email confirmed. */
  signUpWithEmail: (email: string, password: string) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  /** Handle a deep link carrying an auth code (email confirmation, password reset). */
  completeFromUrl: (url: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AUTH_REDIRECT = 'auth-callback';

/**
 * The browser version opens on its welcome page the first time even when no account service is
 * set up (the apps skip welcome and setup then). Onboarding is then kept in the database alone.
 */
const SHOW_WELCOME_WITHOUT_ACCOUNTS = Platform.OS === 'web';

function client() {
  if (!supabase) throw new Error('Accounts are not set up for this build.');
  return supabase;
}

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [session, setSession] = useState<Session | null>(null);
  const [onboarded, setOnboarded] = useState(false);
  const [returning, setReturning] = useState(false);
  const [ready, setReady] = useState(!authConfigured && !SHOW_WELCOME_WITHOUT_ACCOUNTS);

  useEffect(() => {
    if (!supabase) {
      // No accounts: the browser still opens on its welcome page the first time.
      if (SHOW_WELCOME_WITHOUT_ACCOUNTS) {
        getKv(db, 'meta')
          .then((meta) => setOnboarded(meta.onboarded === true))
          .catch(() => setOnboarded(true))
          .finally(() => setReady(true));
      }
      return;
    }
    let alive = true;
    (async () => {
      const meta = await getKv(db, 'meta');
      const { data } = await supabase.auth.getSession();
      if (!alive) return;
      setSession(data.session);
      setOnboarded(meta.onboarded === true || data.session !== null);
      setReturning(meta.signedOut === true && data.session === null);
      setReady(true);
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      // Logged out (signed out, account deleted, or the session ended): back to the log-in screen.
      if (event === 'SIGNED_OUT') {
        signOutOfGoogle().catch(() => undefined);
        setOnboarded(false);
        setReturning(true);
        setKv(db, 'meta', 'onboarded', false)
          .then(() => setKv(db, 'meta', 'signedOut', true))
          .catch(() => undefined);
      }
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [db]);

  const finishOnboarding = useCallback(async () => {
    await setKv(db, 'meta', 'onboarded', true);
    await setKv(db, 'meta', 'signedOut', false);
    setOnboarded(true);
    setReturning(false);
  }, [db]);

  const completeFromUrl = useCallback(async (url: string) => {
    const { code, error } = parseAuthRedirect(url);
    if (error) throw new Error(error);
    if (!code) return;
    const { error: exchangeError } = await client().auth.exchangeCodeForSession(code);
    fail(exchangeError);
  }, []);

  const signInWithOAuth = useCallback(
    async (provider: OAuthProvider): Promise<boolean> => {
      const redirectTo = Linking.createURL(AUTH_REDIRECT);
      const { data, error } = await client().auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true } });
      fail(error);
      if (!data.url) throw new Error('Could not start sign-in.');
      if (Platform.OS === 'web') {
        // The browser version is cross-origin isolated for its database, which cuts a popup off
        // from the page that opened it; so the whole page goes to the sign-in and comes back to
        // /auth-callback, which finishes it. The page is leaving: never settle.
        window.location.assign(data.url);
        return new Promise<boolean>(() => undefined);
      }
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') return false; // cancelled or dismissed
      await completeFromUrl(result.url);
      return true;
    },
    [completeFromUrl],
  );

  const signInWithApple = useCallback(async (): Promise<boolean> => {
    // iOS uses the native Sign in with Apple sheet (App Store guideline 4.8);
    // Android and web fall back to Apple's web flow.
    if (Platform.OS !== 'ios') return signInWithOAuth('apple');
    let credential: AppleAuthentication.AppleAuthenticationCredential;
    try {
      credential = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      });
    } catch (e) {
      if (e && typeof e === 'object' && 'code' in e && e.code === 'ERR_REQUEST_CANCELED') return false;
      throw e;
    }
    if (!credential.identityToken) throw new Error('Apple did not return an identity token.');
    const { error } = await client().auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
    fail(error);
    // Apple only shares the name on the very first sign-in, so keep it.
    const name = credential.fullName ? AppleAuthentication.formatFullName(credential.fullName) : '';
    if (name) await client().auth.updateUser({ data: { full_name: name } });
    return true;
  }, [signInWithOAuth]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    // iOS uses Google's native account sheet, so no "wants to use supabase.co to sign in" prompt.
    if (!nativeGoogleSignIn) return signInWithOAuth('google');
    const token = await getGoogleIdToken();
    if (!token) return false; // cancelled
    const { error } = await client().auth.signInWithIdToken({ provider: 'google', token });
    fail(error);
    return true;
  }, [signInWithOAuth]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const { error } = await client().auth.signInWithPassword({ email: email.trim(), password });
    fail(error);
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string) => {
    const { data, error } = await client().auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: Linking.createURL(AUTH_REDIRECT) },
    });
    fail(error);
    return data.session === null;
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    const { error } = await client().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: Linking.createURL(AUTH_REDIRECT, { queryParams: { next: 'new-password' } }),
    });
    fail(error);
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    const { error } = await client().auth.updateUser({ password });
    fail(error);
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await client().auth.signOut();
    fail(error);
  }, []);

  const deleteAccount = useCallback(async () => {
    // Signed in with Apple: revoke the app's access to the Apple ID first (App Store
    // guideline 5.1.1(v)). That needs a fresh authorization code, so Apple asks once more.
    const user = session?.user;
    const usedApple = user?.app_metadata?.provider === 'apple' || (user?.app_metadata?.providers as string[] | undefined)?.includes('apple');
    if (usedApple && Platform.OS === 'ios' && (await AppleAuthentication.isAvailableAsync())) {
      let code: string | null;
      try {
        code = (await AppleAuthentication.signInAsync({ requestedScopes: [] })).authorizationCode;
      } catch (e) {
        if (e && typeof e === 'object' && 'code' in e && e.code === 'ERR_REQUEST_CANCELED') throw new Error('Deleting was cancelled. Confirm with Apple to delete your account.');
        throw e;
      }
      if (code) {
        // A failed revoke shouldn't keep someone from deleting their account.
        const { error } = await client().functions.invoke('revoke-apple', { body: { authorizationCode: code } });
        if (error) console.warn('Apple revoke failed', error);
      }
    }
    // The progress files in Storage first (the database can't remove them), then the server-side
    // function removes the auth user; the progress row cascades with it.
    if (user) await deleteCloudFiles(user.id);
    const { error } = await client().rpc('delete_account');
    fail(error);
    await client().auth.signOut({ scope: 'local' });
  }, [session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      configured: authConfigured,
      session,
      user: session?.user ?? null,
      onboarded: (!authConfigured && !SHOW_WELCOME_WITHOUT_ACCOUNTS) || onboarded,
      returning,
      finishOnboarding,
      signInWithApple,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      updatePassword,
      completeFromUrl,
      signOut,
      deleteAccount,
    }),
    [session, onboarded, returning, finishOnboarding, signInWithApple, signInWithGoogle, signInWithEmail, signUpWithEmail, sendPasswordReset, updatePassword, completeFromUrl, signOut, deleteAccount],
  );

  if (!ready) return null;
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** Human-readable name for the signed-in account. */
export function accountLabel(user: User): string {
  const name = typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '';
  return name || user.email || 'Signed in';
}
