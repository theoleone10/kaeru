import Ionicons from '@expo/vector-icons/Ionicons';
import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { useAuth } from '../auth/AuthProvider';
import { useApp } from '../state/AppProvider';
import { radius, spacing, TAP } from '../theme/colors';
import { Icon } from './Icon';
import { GoogleLogo, ProviderButton } from './SignInLinks';

export { LegalNote, NoAccountLink } from './SignInLinks';

/**
 * Apple, Google and email sign-in buttons. Calls `onSignedIn` after a successful sign-in.
 * `newAccount` opens the email screen on creating an account rather than signing in.
 */
export function SignInOptions({ onSignedIn, newAccount = false }: { onSignedIn: () => void; newAccount?: boolean }) {
  const { colors, isDark } = useApp();
  const { signInWithApple, signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState<'apple' | 'google' | null>(null);
  const [nativeApple, setNativeApple] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') AppleAuthentication.isAvailableAsync().then(setNativeApple);
  }, []);

  const run = async (which: 'apple' | 'google') => {
    setBusy(which);
    try {
      const ok = which === 'apple' ? await signInWithApple() : await signInWithGoogle();
      if (ok) onSignedIn();
    } catch (e) {
      Alert.alert('Sign-in failed', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ gap: spacing.md }}>
      {nativeApple ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={isDark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={radius.md}
          style={{ height: TAP + 2, opacity: busy ? 0.6 : 1 }}
          onPress={() => !busy && run('apple')}
        />
      ) : (
        <ProviderButton
          icon={<Ionicons name="logo-apple" size={20} color={isDark ? '#000000' : '#FFFFFF'} />}
          label="Continue with Apple"
          onPress={() => run('apple')}
          busy={busy === 'apple'}
          disabled={!!busy}
          face={isDark ? { bg: '#FFFFFF', lip: colors.textMuted, fg: '#000000' } : { bg: '#1B1F33', lip: '#000000', fg: '#FFFFFF' }}
        />
      )}
      <ProviderButton icon={<GoogleLogo />} label="Continue with Google" onPress={() => run('google')} busy={busy === 'google'} disabled={!!busy} />
      <ProviderButton
        icon={<Icon name="mail" size={20} color={colors.accentInk} />}
        label="Continue with email"
        onPress={() => router.push(newAccount ? { pathname: '/email-auth', params: { mode: 'signup' } } : '/email-auth')}
        disabled={!!busy}
      />
    </View>
  );
}

