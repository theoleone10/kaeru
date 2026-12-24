import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/AuthProvider';
import { Mascot } from '@/components/Mascot';
import { PlacementFlow, type Level } from '@/components/PlacementFlow';
import { Icon } from '@/components/Icon';
import { Choice, ChoiceList, Heading, StepBar } from '@/components/SetupChoice';
import { LegalNote, NoAccountLink, SignInOptions } from '@/components/SignInOptions';
import { Button, T } from '@/components/ui';
import { setKv } from '@/db/repo';
import { KANA_LESSONS } from '@/kana/data';
import { passKanaLessons } from '@/kana/repo';
import { useApp } from '@/state/AppProvider';
import { TOUR_PENDING } from '@/tour/tour';
import { spacing } from '@/theme/colors';
import { ANOTHER_DEVICE } from '@/platform/device';
import { useSidePadding } from '@/theme/layout';

const STEPS = ['level', 'kana', 'account'] as const;
type Step = (typeof STEPS)[number];

type KanaChoice = 'yes' | 'known' | 'later';
const KANA_CHOICES: { value: KanaChoice; title: string; detail: string }[] = [
  { value: 'yes', title: 'Yes, teach me', detail: 'Short lessons, hiragana then katakana, on a kana line' },
  { value: 'known', title: 'I can already read them', detail: 'The course is marked as done' },
  { value: 'later', title: 'Not now', detail: 'It stays on your profile for whenever you want it' },
];

/**
 * Setting up a new account: level, kana, then sign up; other choices live in Settings.
 */
export default function Setup() {
  const side = useSidePadding();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { colors, updateSettings } = useApp();
  const { finishOnboarding, configured } = useAuth();
  // Without an account service (a browser build with no accounts), setup ends after kana.
  const steps: readonly Step[] = configured ? STEPS : STEPS.filter((s) => s !== 'account');
  const [step, setStep] = useState<Step>('level');
  /** From the first question; suggests the kana answer (brand new: learn them). */
  const [level, setLevel] = useState<Level | null>(null);
  const [kana, setKana] = useState<KanaChoice | null>(null);
  /** While the placement quiz runs it has its own progress bar, so the step bar steps aside. */
  const [quizzing, setQuizzing] = useState(false);

  const index = steps.indexOf(step);
  const last = index === steps.length - 1;
  const next = () => {
    if (last) finishOnboarding().catch(() => undefined);
    else setStep(steps[index + 1]);
  };
  const back = () => (index === 0 ? router.back() : setStep(steps[index - 1]));

  /** The kana line only if they want lessons; "already read them" marks the course done. */
  const confirmKana = async () => {
    if (!kana) return;
    await updateSettings({ studyKana: kana === 'yes' }).catch(() => undefined);
    if (kana === 'known') {
      await passKanaLessons(
        db,
        KANA_LESSONS.map((l) => l.id),
        Date.now(),
      ).catch(() => undefined);
    }
    // Someone new: show them around once they reach the Line (TourOverlay).
    await setKv(db, 'meta', TOUR_PENDING, true).catch(() => undefined);
    next();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top + spacing.md }}>
      {Platform.OS === 'web' ? (
        // In a browser: a website's header with Kaeru's name, the steps in the middle and Back.
        <View style={[styles.webHeader, { backgroundColor: colors.surface, borderBottomColor: colors.border, marginTop: -spacing.md }]}>
          <View style={styles.webBrand}>
            <Mascot size={32} />
            <T variant="title" jp={false} style={{ fontSize: 20, lineHeight: 25 }}>
              Kaeru
            </T>
          </View>
          <View style={{ flex: 1, alignItems: 'center' }}>
            {!quizzing && (
              <View style={{ width: '100%', maxWidth: 360, gap: 6 }}>
                <T variant="small" color={colors.textMuted} jp={false} style={{ textAlign: 'center', fontWeight: '700' }}>
                  {`Step ${index + 1} of ${steps.length}`}
                </T>
                <StepBar step={index + 1} count={steps.length} />
              </View>
            )}
          </View>
          <View style={[styles.webBrand, { justifyContent: 'flex-end' }]}>
            {!quizzing && (
              <Pressable onPress={back} accessibilityRole="button" hitSlop={8} style={({ pressed }) => [styles.webBack, { opacity: pressed ? 0.6 : 1 }]}>
                <Icon name="chevronLeft" size={18} color={colors.accentInk} strokeWidth={2.6} />
                <T variant="body" color={colors.accentInk} jp={false} style={{ fontWeight: '700', fontSize: 15 }}>
                  Back
                </T>
              </Pressable>
            )}
          </View>
        </View>
      ) : !quizzing && (
        <View style={styles.header}>
          <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} style={({ pressed }) => [styles.back, { opacity: pressed ? 0.6 : 1 }]}>
            <Icon name="chevronLeft" size={22} color={colors.accentInk} strokeWidth={2.6} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <StepBar step={index + 1} count={steps.length} />
          </View>
          <View style={{ width: 32 }} />
        </View>
      )}

      {step === 'level' ? (
        <PlacementFlow
          onLevel={(l) => {
            setLevel(l);
            if (!kana) setKana(l === 'new' ? 'yes' : null);
          }}
          onFinish={next}
          onQuizChange={setQuizzing}
          bottomInset={insets.bottom}
        />
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: side, paddingBottom: insets.bottom + spacing.xl }]}>
          {step === 'kana' && (
            <>
              <Heading
                title="Learn to read kana?"
                body="Hiragana and katakana are the two Japanese alphabets, 46 sounds each. Everything else builds on them."
              />
              <ChoiceList>
                {KANA_CHOICES.map((c) => (
                  <Choice
                    key={c.value}
                    title={c.title}
                    detail={c.detail}
                    note={c.value === 'yes' && level === 'new' ? 'Recommended' : undefined}
                    selected={kana === c.value}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => undefined);
                      setKana(c.value);
                    }}
                  />
                ))}
              </ChoiceList>
            </>
          )}

          {step === 'account' && (
            <>
              <View style={{ alignItems: 'center' }}>
                <Mascot size={96} mood="cheer" bounce />
              </View>
              <Heading title="Save your progress" body={`Create an account to back up your progress and pick it up on ${ANOTHER_DEVICE}.`} />
              <SignInOptions onSignedIn={finishOnboarding} newAccount />
            </>
          )}

          <View style={{ flex: 1 }} />

          {step === 'account' ? (
            <View style={{ gap: spacing.md }}>
              <NoAccountLink onPress={finishOnboarding} />
              <LegalNote />
            </View>
          ) : (
            <Button
              label={last ? 'Start learning' : 'Continue'}
              onPress={step === 'kana' ? confirmKana : next}
              disabled={step === 'kana' && !kana}
            />
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: 12, minHeight: 44 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  webHeader: { flexDirection: 'row', alignItems: 'center', height: 64, borderBottomWidth: 1, paddingHorizontal: spacing.xl, marginBottom: spacing.md },
  webBrand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, width: 160 },
  webBack: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  content: { flexGrow: 1, paddingHorizontal: 20, paddingTop: spacing.xl, gap: 26 },
});
