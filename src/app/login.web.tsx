import { router, Stack } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { Icon } from '@/components/Icon';
import { Mascot } from '@/components/Mascot';
import { LegalNote, NoAccountLink, SignInOptions } from '@/components/SignInOptions';
import { T } from '@/components/ui';
import { useApp } from '@/state/AppProvider';
import { radius, spacing } from '@/theme/colors';

/** From this width up the page has a coloured panel beside the form. */
const SPLIT_MIN = 900;

const REASONS = ['Your line and every stop you have learned', 'Reviews that are due, on the day they are due', 'Your decks, streak and study time'];

/**
 * Signing in, in a browser: a coloured panel on the left, the form on the right. The apps use
 * login.tsx, with the email form on its own screen.
 */
export default function Login() {
  const { colors } = useApp();
  const { finishOnboarding, returning } = useAuth();
  const { width } = useWindowDimensions();
  const split = width >= SPLIT_MIN;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/welcome'));

  const form = (
    <View style={[styles.form, { backgroundColor: colors.surface, borderColor: colors.border, padding: width >= 600 ? spacing.xxl : spacing.xl }]}>
      <View style={{ gap: spacing.xs }}>
        <View accessibilityRole="header">
          <T variant="title" style={{ fontSize: 30, lineHeight: 38 }}>
            Welcome back
          </T>
        </View>
        <T variant="muted" style={{ fontSize: 16 }}>
          Sign in to pick up where you left off.
        </T>
      </View>
      <SignInOptions onSignedIn={finishOnboarding} />
      <View style={[styles.rule, { backgroundColor: colors.border }]} />
      <NoAccountLink onPress={finishOnboarding} />
      <LegalNote />
    </View>
  );

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false, title: 'Sign in' }} />
      {split && (
        <View style={[styles.panel, { backgroundColor: colors.accent }]}>
          <View style={styles.brand}>
            <Mascot size={36} />
            <T variant="title" color={colors.accentText} jp={false} style={{ fontSize: 21, lineHeight: 26 }}>
              Kaeru
            </T>
          </View>
          <View style={{ flex: 1 }} />
          <View style={{ gap: spacing.xl, maxWidth: 440 }}>
            <Mascot size={120} mood="happy" bounce />
            <T variant="title" color={colors.accentText} style={{ fontSize: 40, lineHeight: 48 }}>
              Your line is waiting for you.
            </T>
            <View style={{ gap: spacing.md }}>
              {REASONS.map((r) => (
                <View key={r} style={styles.reason}>
                  <View style={[styles.tick, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
                    <Icon name="check" size={14} color={colors.accentText} strokeWidth={3} />
                  </View>
                  <T variant="body" color={colors.accentText} style={{ fontSize: 17, lineHeight: 24, flex: 1 }}>
                    {r}
                  </T>
                </View>
              ))}
            </View>
          </View>
          <View style={{ flex: 1.3 }} />
        </View>
      )}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.right}>
        <View style={styles.topRow}>
          {!returning && (
            <Pressable onPress={back} accessibilityRole="link" hitSlop={8} style={({ pressed }) => [styles.backLink, { opacity: pressed ? 0.6 : 1 }]}>
              <Icon name="chevronLeft" size={18} color={colors.accentInk} strokeWidth={2.6} />
              <T variant="body" color={colors.accentInk} jp={false} style={{ fontWeight: '700', fontSize: 15 }}>
                Back
              </T>
            </Pressable>
          )}
          {!split && (
            <View style={[styles.brand, { marginLeft: 'auto' }]}>
              <Mascot size={30} />
              <T variant="title" jp={false} style={{ fontSize: 19, lineHeight: 24 }}>
                Kaeru
              </T>
            </View>
          )}
        </View>
        <View style={styles.formWrap}>{form}</View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { width: '42%', maxWidth: 620, paddingHorizontal: 56, paddingVertical: spacing.xl },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 40 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tick: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  right: { flexGrow: 1, paddingHorizontal: spacing.xl, paddingVertical: spacing.xl },
  topRow: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  formWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xl },
  form: { width: '100%', maxWidth: 440, borderRadius: radius.lg, borderWidth: 1, gap: spacing.xl },
  rule: { height: 1, marginVertical: -spacing.sm },
});
