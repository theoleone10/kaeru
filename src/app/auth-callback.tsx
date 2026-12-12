import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/auth/supabase';
import { Mascot } from '@/components/Mascot';
import { useApp } from '@/state/AppProvider';
import { spacing } from '@/theme/colors';

/**
 * Landing route for auth deep links (kaeru://auth-callback?code=…):
 * email confirmation, password reset, and OAuth redirects that open the app directly.
 */
export default function AuthCallback() {
  const { colors } = useApp();
  const { completeFromUrl, finishOnboarding, onboarded } = useAuth();
  const params = useLocalSearchParams<{ code?: string; error_description?: string; next?: string }>();
  const handled = useRef(false);
  const [target, setTarget] = useState<'/' | '/new-password' | null>(null);

  // Open the app only once the guard has re-rendered with onboarded = true; before that
  // '/' and '/new-password' are still protected routes (as in email-auth).
  useEffect(() => {
    if (target && onboarded) router.replace(target);
  }, [target, onboarded]);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    (async () => {
      try {
        if (params.error_description) throw new Error(params.error_description);
        if (params.code) await completeFromUrl(`?code=${encodeURIComponent(params.code)}`);
      } catch (e) {
        // The in-app browser may already have exchanged this code; only complain if we're still signed out.
        const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
        if (!data.session) Alert.alert('Sign-in failed', e instanceof Error ? e.message : String(e));
      }
      const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
      if (data.session) {
        await finishOnboarding();
        setTarget(params.next === 'new-password' ? '/new-password' : '/');
      } else {
        router.replace('/');
      }
    })();
  }, [params.code, params.error_description, params.next, completeFromUrl, finishOnboarding]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, backgroundColor: colors.background }}>
      <Mascot size={96} mood="think" bounce />
      <ActivityIndicator color={colors.accentInk} />
    </View>
  );
}
