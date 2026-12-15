import { router, Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Celebration } from '@/components/Celebration';
import { NextUp } from '@/components/DayPlan';
import { Icon } from '@/components/Icon';
import { FuriganaToggle, LessonContent } from '@/components/LessonContent';
import { ReminderPrompt } from '@/components/ReminderPrompt';
import { ReviewSession } from '@/components/ReviewSession';
import { MilestonePopup } from '@/components/ShareMilestone';
import { LineStamp, Stamp } from '@/components/Stamp';
import { StreakExtended } from '@/components/StreakExtended';
import { Button, ProgressBar, T } from '@/components/ui';
import { curriculum } from '@/content/loader';
import { stationOf } from '@/content/units';
import type { GrammarPoint, JlptLevel } from '@/content/types';
import { useToday } from '@/daily/useToday';
import { saveQuizResults } from '@/db/repo';
import { nativeGraderAvailable, sentencePracticeOn } from '@/sentence/grader';
import { useModelState } from '@/sentence/model';
import { completedLevels, newlyCompleted, shareMomentFor } from '@/share/milestones';
import { buildQuiz, cardsFromQuiz, QUIZ_PER_POINT, type QuizAnswer, type QuizItem } from '@/srs/quiz';
import { stampCode, stampState } from '@/stamps/stamps';
import { useApp } from '@/state/AppProvider';
import { spacing } from '@/theme/colors';
import { useSidePadding } from '@/theme/layout';

/**
 * Read each point of `batch`, then a short quiz of a few sentences per point. When the quiz
 * is over the points go into the SRS, scheduled by how the quiz went.
 *
 * Leaving while reading needs no confirmation (nothing is lost); leaving mid-quiz does.
 * The progress bar only shows when there is more than one point to read.
 */
export function LessonFlow({ batch, closeIcon = 'close' }: { batch: GrammarPoint[]; closeIcon?: 'close' | 'chevronLeft' }) {
  const side = useSidePadding();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { colors, settings, refresh, cards, cardsById, lines } = useApp();
  const model = useModelState();
  const { streak, plan, loaded } = useToday();

  const [index, setIndex] = useState(0);
  const [step, setStep] = useState<'learn' | 'quiz'>('learn');
  const [quizItems, setQuizItems] = useState<QuizItem[]>([]);
  const [passed, setPassed] = useState<Map<string, boolean> | null>(null);
  /** Whether today already counted for the streak when the quiz ended. */
  const [metBefore, setMetBefore] = useState<boolean | null>(null);
  /** JLPT levels already complete when the quiz ended, to spot one this lesson finished. */
  const [levelsBefore, setLevelsBefore] = useState<JlptLevel[] | null>(null);
  const scroll = useRef<ScrollView>(null);

  const close = () => {
    if (step === 'quiz' && !passed) {
      Alert.alert('Leave the quiz?', 'These grammar points won’t be added to your reviews until you finish the quiz.', [
        { text: 'Stay', style: 'cancel' },
        { text: 'Leave', style: 'destructive', onPress: () => router.back() },
      ]);
    } else {
      router.back();
    }
  };

  const go = (i: number) => {
    setIndex(i);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  const startQuiz = () => {
    const includeSentences = sentencePracticeOn(settings, model.paused) && !(nativeGraderAvailable() && model.status === 'failed');
    setQuizItems(buildQuiz(batch, Math.random, QUIZ_PER_POINT, includeSentences));
    setStep('quiz');
  };

  /**
   * Called once, when the last cloze item is done and before any sentence item, so the
   * points are in reviews even if the learner quits while writing sentences. Sentence
   * items never reach here: they don't affect scheduling.
   */
  const finishQuiz = async (answers: QuizAnswer[]) => {
    setMetBefore(streak.goalMetToday);
    setLevelsBefore(completedLevels(curriculum, cards));
    const seeds = cardsFromQuiz(batch, answers, Date.now());
    await saveQuizResults(db, seeds, answers);
    setPassed(new Map(seeds.map((s) => [s.card.grammar_id, s.passed])));
    await refresh();
  };

  // Swiping back is fine while reading, and once the quiz is saved; before that it would skip the confirmation.
  const screenOptions = <Stack.Screen options={{ headerShown: false, gestureEnabled: step === 'learn' || !!passed }} />;

  if (step === 'quiz') {
    const sentenceTotal = quizItems.filter((q) => q.kind === 'sentence').length;
    return (
      <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: colors.background }}>
        {screenOptions}
        <ReviewSession
          onClose={close}
          closeLabel="Close lessons"
          quiz={{ items: quizItems, onComplete: finishQuiz }}
          bottomInset={insets.bottom}
          emptyState={(_next, summary) => {
            const shaky = batch.filter((p) => passed?.get(p.id) === false);
            const finishedLevels = levelsBefore ? newlyCompleted(levelsBefore, completedLevels(curriculum, cards)) : [];
            // A streak milestone is offered only when this lesson is what extended the streak.
            const share = shareMomentFor(finishedLevels, metBefore === false ? streak : { days: streak.days, goalMetToday: false });
            // The lesson's new stamps take the frog's place; finishing a line shows the line's own stamp.
            const lineDone = finishedLevels[0];
            const stamped = batch.map((p) => ({ p, station: stationOf(p.id) })).filter((x) => x.station && cardsById.has(x.p.id));
            const hero = lineDone ? (
              <LineStamp level={lineDone} color={lines[lineDone]?.line ?? colors.accent} size={180} />
            ) : stamped.length > 0 ? (
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {stamped.map(({ p, station }) => (
                  <Stamp
                    key={p.id}
                    code={stampCode(station!)}
                    title={p.title}
                    state={stampState(cardsById.get(p.id), Date.now()) === 'gold' ? 'gold' : 'stamped'}
                    color={lines[p.level]?.line ?? colors.accent}
                    size={stamped.length === 1 ? 150 : 120}
                    tilt={-8}
                  />
                ))}
              </View>
            ) : undefined;
            return (
              <Celebration
                hero={hero}
                title={lineDone ? `End of the ${lineDone} line` : 'Lesson complete!'}
                subtitle={
                  shaky.length === 0
                    ? `${batch.map((p) => p.title).join(' and ')} ${batch.length === 1 ? 'is' : 'are'} in your reviews now. First review in a couple of days.`
                    : `Added to your reviews. ${shaky.map((p) => p.title).join(' and ')} ${shaky.length === 1 ? 'needs another look, so it comes' : 'need another look, so they come'} back in tomorrow’s reviews.`
                }
                confetti={shaky.length === 0}
                sound="lesson"
                stats={[
                  { label: 'Learned', value: String(batch.length), tone: 'accent' },
                  { label: 'Quiz', value: summary.reviewed ? `${summary.correct}/${summary.reviewed}` : '—', tone: 'green' },
                  ...(sentenceTotal > 0 ? [{ label: 'Sentences', value: `${summary.sentencesCorrect}/${sentenceTotal}`, tone: 'accent' as const }] : []),
                ]}
              >
                {metBefore === false && streak.goalMetToday && <StreakExtended days={streak.days} />}
                <NextUp from="learn" />
                {stamped.length > 0 && <Button label="Open stamp book" kind="ghost" onPress={() => router.push(lineDone ? { pathname: '/stamps', params: { level: lineDone } } : '/stamps')} sound={false} />}
                <ReminderPrompt />
                <MilestonePopup moment={share} dayDone={plan.allDone} loaded={loaded} />
              </Celebration>
            );
          }}
        />
      </View>
    );
  }

  const point = batch[index];
  const last = index === batch.length - 1;
  const several = batch.length > 1;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {screenOptions}
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={closeIcon === 'close' ? 'Close lessons' : 'Back'} hitSlop={8} style={styles.close}>
          <Icon name={closeIcon} size={closeIcon === 'close' ? 22 : 24} color={closeIcon === 'close' ? colors.textFaint : colors.accentInk} strokeWidth={2.6} />
        </Pressable>
        {several ? (
          <>
            <View style={{ flex: 1 }} accessibilityLabel={`Lesson ${index + 1} of ${batch.length}`}>
              <ProgressBar value={(index + 1) / batch.length} height={14} color={colors.accent} />
            </View>
            <T variant="small" style={{ fontWeight: '700' }} jp={false}>
              {`${index + 1} of ${batch.length}`}
            </T>
          </>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <FuriganaToggle />
      </View>
      <ScrollView ref={scroll} contentContainerStyle={{ paddingHorizontal: side, paddingTop: spacing.md, paddingBottom: spacing.xxl }}>
        <LessonContent key={point.id} point={point} kicker="new" tapToAdd />
      </ScrollView>
      <View style={[styles.footer, { paddingHorizontal: side, paddingBottom: insets.bottom + spacing.md, borderTopColor: colors.border, backgroundColor: colors.background }]}>
        {several && <Button label="Back" kind="ghost" onPress={() => go(index - 1)} disabled={index === 0} style={{ flex: 1 }} />}
        <Button label={last ? 'Take the quiz' : 'Next'} onPress={last ? startQuiz : () => go(index + 1)} style={{ flex: 2 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.sm,
    paddingRight: 20,
    paddingBottom: spacing.sm,
  },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth * 2 },
});
