import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useAuth } from '../auth/AuthProvider';
import { MIN_PASSWORD, validEmail } from '../auth/validation';
import { ON_THIS_DEVICE } from '../platform/device';
import { useApp } from '../state/AppProvider';
import { radius, spacing, TAP } from '../theme/colors';
import { GoogleLogo, ProviderButton } from './SignInLinks';
import { Button, fontStyle, T } from './ui';

export { LegalNote, NoAccountLink } from './SignInLinks';

type Mode = 'signin' | 'signup';
type Note = { tone: 'error' | 'info'; text: string } | null;

/**
 * The browser's sign-in form: Google and Apple, then email and password right on the page (the
 * apps open a separate email screen instead). Same props as the apps' SignInOptions.
 * `newAccount` starts on creating an account rather than signing in.
 */
export function SignInOptions({ onSignedIn, newAccount = false }: { onSignedIn: () => void; newAccount?: boolean }) {
  const { colors, isDark } = useApp();
  const { onboarded, signInWithApple, signInWithGoogle, signInWithEmail, signUpWithEmail, sendPasswordReset } = useAuth();
  const [mode, setMode] = useState<Mode>(newAccount ? 'signup' : 'signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<'apple' | 'google' | 'email' | null>(null);
  const [note, setNote] = useState<Note>(null);

  const provider = async (which: 'apple' | 'google') => {
    setNote(null);
    setBusy(which);
    try {
      // The page goes to Apple or Google and comes back to /auth-callback, which finishes signing in.
      const ok = which === 'apple' ? await signInWithApple() : await signInWithGoogle();
      if (ok) onSignedIn();
    } catch (e) {
      setNote({ tone: 'error', text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  const submit = async () => {
    setNote(null);
    if (!validEmail(email)) return setNote({ tone: 'error', text: 'Enter a valid email address.' });
    if (mode === 'signup' && password.length < MIN_PASSWORD) return setNote({ tone: 'error', text: `Use a password of at least ${MIN_PASSWORD} characters.` });
    if (mode === 'signin' && !password) return setNote({ tone: 'error', text: 'Enter your password.' });
    setBusy('email');
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
        onSignedIn();
      } else if (await signUpWithEmail(email, password)) {
        setMode('signin');
        setPassword('');
        setNote({ tone: 'info', text: `We sent a link to ${email.trim()}. Open it ${ON_THIS_DEVICE} to finish creating your account, then sign in here.` });
      } else {
        onSignedIn();
      }
    } catch (e) {
      setNote({ tone: 'error', text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  const forgot = async () => {
    setNote(null);
    if (!validEmail(email)) return setNote({ tone: 'error', text: 'Type the email address for your account first, then choose Forgot password.' });
    try {
      await sendPasswordReset(email);
      setNote({ tone: 'info', text: `We sent a link to reset your password to ${email.trim()}. Open it ${ON_THIS_DEVICE}.` });
    } catch (e) {
      setNote({ tone: 'error', text: e instanceof Error ? e.message : String(e) });
    }
  };

  // Before setup is done, "create an account" goes through setup (level and kana first).
  const switchMode = () => {
    setNote(null);
    if (mode === 'signin' && !onboarded) router.push('/setup');
    else setMode(mode === 'signin' ? 'signup' : 'signin');
  };

  const input = [styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }];

  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ gap: spacing.md }}>
        <ProviderButton icon={<GoogleLogo />} label="Continue with Google" onPress={() => provider('google')} busy={busy === 'google'} disabled={!!busy} />
        <ProviderButton
          icon={<Ionicons name="logo-apple" size={20} color={isDark ? '#000000' : '#FFFFFF'} />}
          label="Continue with Apple"
          onPress={() => provider('apple')}
          busy={busy === 'apple'}
          disabled={!!busy}
          face={isDark ? { bg: '#FFFFFF', lip: colors.textMuted, fg: '#000000' } : { bg: '#1B1F33', lip: '#000000', fg: '#FFFFFF' }}
        />
      </View>

      <View style={styles.or} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.rule, { backgroundColor: colors.border }]} />
        <T variant="small" color={colors.textFaint} style={{ fontWeight: '700' }}>
          or with email
        </T>
        <View style={[styles.rule, { backgroundColor: colors.border }]} />
      </View>

      <View style={{ gap: spacing.sm }}>
        <T variant="body" style={styles.label}>
          Email
        </T>
        <TextInput
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          placeholderTextColor={colors.textFaint}
          accessibilityLabel="Email"
          style={input}
          onSubmitEditing={submit}
        />
      </View>

      <View style={{ gap: spacing.sm }}>
        <View style={styles.labelRow}>
          <T variant="body" style={styles.label}>
            Password
          </T>
          {mode === 'signin' && (
            <Pressable onPress={forgot} accessibilityRole="button" hitSlop={8}>
              <T variant="small" color={colors.accentInk} style={{ fontWeight: '700' }}>
                Forgot password?
              </T>
            </Pressable>
          )}
        </View>
        <View>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            placeholder={mode === 'signup' ? `At least ${MIN_PASSWORD} characters` : ''}
            placeholderTextColor={colors.textFaint}
            accessibilityLabel="Password"
            style={[input, { paddingRight: 64 }]}
            onSubmitEditing={submit}
          />
          <Pressable onPress={() => setShowPassword(!showPassword)} accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'} style={styles.show}>
            <T variant="small" color={colors.textMuted} style={{ fontWeight: '700' }}>
              {showPassword ? 'Hide' : 'Show'}
            </T>
          </Pressable>
        </View>
      </View>

      {note && (
        <View accessibilityRole="alert" style={[styles.note, { backgroundColor: note.tone === 'error' ? colors.wrongSoft : colors.accentSoft }]}>
          <T variant="body" color={note.tone === 'error' ? colors.wrongText : colors.accentInk} style={{ fontSize: 15, lineHeight: 21 }}>
            {note.text}
          </T>
        </View>
      )}

      <Button label={mode === 'signin' ? 'Sign in' : 'Create account'} onPress={submit} loading={busy === 'email'} disabled={!!busy && busy !== 'email'} />

      <Pressable onPress={switchMode} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'center', minHeight: 36, justifyContent: 'center' }}>
        <T variant="body" style={{ textAlign: 'center', fontSize: 15 }}>
          {mode === 'signin' ? 'New to Kaeru? ' : 'Already have an account? '}
          <T variant="body" color={colors.accentInk} style={{ fontWeight: '700', fontSize: 15 }}>
            {mode === 'signin' ? 'Create an account' : 'Sign in'}
          </T>
        </T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  or: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rule: { flex: 1, height: 1 },
  label: { fontSize: 15, fontWeight: '700' },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  input: { minHeight: TAP - 4, borderWidth: 2, borderRadius: radius.md, paddingHorizontal: spacing.lg, fontSize: 16, ...fontStyle({ fontWeight: '500' }, false) },
  show: { position: 'absolute', right: 6, top: 0, bottom: 0, justifyContent: 'center', paddingHorizontal: spacing.md },
  note: { borderRadius: radius.sm, padding: spacing.md },
});
