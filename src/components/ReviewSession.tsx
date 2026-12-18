import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getPoint } from '../content/loader';
import type { Example, GrammarPoint } from '../content/types';
import { getAllCards, getCard, getExampleSeen, saveReview, undoReview } from '../db/repo';
import { checkAnswer, isRetry, type CheckResult } from '../review/answerCheck';
import { convertRomajiInput, finalizeInput } from '../review/kanaInput';
import { pickExample } from '../srs/exampleRotation';
import type { QuizAnswer, QuizItem } from '../srs/quiz';
import { startOfNextLocalDay } from '../stats/dates';
import { nextDueAt, todaysReviews } from '../srs/queue';
import { gradeCard, type StoredCard } from '../srs/scheduler';
import { playSound } from '../sound/sounds';
import { useApp } from '../state/AppProvider';
import { FONTS, spacing } from '../theme/colors';
import { maxFontScale } from '../theme/textScale';
import { ClozeSentence } from './Furigana';
import { Icon } from './Icon';
import { KeyboardAvoidView, QuizDock, quizDockStyles, QuizVerdict, useKeyboardShown } from './QuizDock';
import { SentenceWriter } from './SentenceWriter';
import { WordTapProvider } from './WordPress';
import { SpeakButton } from './SpeakButton';
import { showToast } from './Toast';
import { Button, ProgressBar, T } from './ui';
import { useSidePadding } from '../theme/layout';
import { useKeys } from '../web/keys';

interface Current {
  /** Absent in a quiz: quiz answers don't touch the SRS until the quiz is over. */
  card?: StoredCard;
  retry?: boolean;
  /** A sentence-writing quiz item: `example` is unused. */
  sentence?: boolean;
  point: GrammarPoint;
  example: Example;
  shownAt: number;
}

type Phase =
  | { kind: 'loading' }
  | { kind: 'answering'; retry?: Exclude<CheckResult, { kind: 'correct' | 'wrong' | 'empty' }> }
  /** `requeued`: a miss that went back on the end of this session's queue. */
  | { kind: 'result'; correct: boolean; answer: string; logId: number; requeued?: boolean }
  /** `held`: reviews due today but over the daily maximum. */
  | { kind: 'done'; nextDue: number | null; held: number };

export interface SessionSummary {
  reviewed: number;
  correct: number;
  /** Quiz only: sentence items answered correctly (they never count in `reviewed` or `correct`). */
  sentencesCorrect: number;
}

/** Index of the first sentence item in a quiz queue (its length when there is none). */
function firstSentence(items: readonly QuizItem[]): number {
  const i = items.findIndex((q) => q.kind === 'sentence');
  return i < 0 ? items.length : i;
}

const PARTICLE_ROMAJI: Record<string, string> = { は: 'ha', へ: 'he', を: 'wo' };

function retryMessage(r: NonNullable<Extract<Phase, { kind: 'answering' }>['retry']>): string {
  switch (r.kind) {
    case 'alternative':
      return r.note;
    case 'kana-trap':
      return `Close! As a particle this is written ${r.particle}. (Type "${PARTICLE_ROMAJI[r.particle]}".)`;
    case 'unconverted':
      return 'Part of your answer is still romaji. Finish the word and try again.';
  }
}

/**
 * The review loop, shared by grammar reviews and the post-lesson quiz.
 * `onlyIds` limits the session to specific grammar points. With `quiz`, it asks the
 * given items instead of due cards (a missed cloze sentence comes back once, after the
 * other cloze items). `quiz.onComplete` gets the cloze answers once, as soon as the last
 * cloze item is done and before any sentence-writing item, so the caller can save then.
 * Sentence items are never scored here; only how many were correct is in the summary.
 */
export function ReviewSession(props: SessionProps) {
  // Words in the sentence open the add-to-deck sheet on a tap here (after answering: see ClozeSentence).
  return (
    <WordTapProvider value>
      <Session {...props} />
    </WordTapProvider>
  );
}

interface SessionProps {
  /** Shows a close button at the left of the top bar (and over the empty state). */
  onClose?: () => void;
  closeLabel?: string;
  onlyIds?: readonly string[];
  emptyState?: (nextDue: number | null, summary: SessionSummary, held: number) => React.ReactNode;
  onFinished?: (summary: SessionSummary) => void;
  /** Extra space below the footer (e.g. when no tab bar sits under it). */
  bottomInset?: number;
  quiz?: { items: QuizItem[]; onComplete: (answers: QuizAnswer[]) => Promise<void> };
}

function Session({
  onlyIds,
  emptyState,
  onFinished,
  bottomInset = 0,
  quiz,
  onClose,
  closeLabel = 'Close',
}: SessionProps) {
  const side = useSidePadding();
  const db = useSQLiteContext();
  const { settings, colors, lines, refresh } = useApp();
  const [queue, setQueue] = useState<StoredCard[]>([]);
  const [current, setCurrent] = useState<Current | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [input, setInput] = useState('');
  const [summary, setSummary] = useState<SessionSummary>({ reviewed: 0, correct: 0, sentencesCorrect: 0 });
  const [combo, setCombo] = useState(0);
  const comboBefore = useRef(0);
  const inputRef = useRef<TextInput>(null);
  const onlySet = useRef(onlyIds ? new Set(onlyIds) : undefined);
  const busy = useRef(false);
  /**
   * The card last graded, and the card last moved on from. A second tap or return that
   * lands before the re-render still sees the old phase; these stop it from grading (or
   * moving on) twice. Each new card or undo makes a new `current`, which clears them.
   */
  const gradedFor = useRef<Current | null>(null);
  const leftFrom = useRef<Current | null>(null);
  const quizQueue = useRef<QuizItem[]>(quiz ? [...quiz.items] : []);
  const quizAnswers = useRef<QuizAnswer[]>([]);
  const quizSaved = useRef(false);
  const quizRef = useRef(quiz);
  // Read when the queue is built, so changing the setting doesn't restart a session.
  const maxPerDay = useRef(settings.grammarMaxReviewsPerDay);
  const [quizLeft, setQuizLeft] = useState(quiz?.items.length ?? 0);
  const [sentencesDone, setSentencesDone] = useState(0);
  const keyboardShown = useKeyboardShown();

  /**
   * Show `card` with `rest` as the queue behind it. Both are set after the database read,
   * in one render: setting the queue first would briefly show one card fewer left (and
   * jump the progress bar) while the previous result is still on screen.
   */
  const present = useCallback(
    async (card: StoredCard, rest: StoredCard[]) => {
      const point = getPoint(card.grammar_id)!;
      const seen = await getExampleSeen(db, card.grammar_id);
      setQueue(rest);
      setCurrent({ card, point, example: pickExample(point.examples, seen), shownAt: Date.now() });
      setInput('');
      setPhase({ kind: 'answering' });
      inputRef.current?.focus();
    },
    [db],
  );

  /** Take the next card, rebuilding the queue from the database when it runs out. */
  const advance = useCallback(
    async (rest: StoredCard[]) => {
      if (quizRef.current) {
        // The cloze part is over once only sentence items (or nothing) are left: save it now.
        if (!quizSaved.current && quizQueue.current.every((q) => q.kind === 'sentence')) {
          try {
            await quizRef.current.onComplete(quizAnswers.current);
          } catch (e) {
            // Not saved: stay on this result, so Continue tries again.
            showToast({ tone: 'bad', text: 'Couldn’t save the quiz. Tap Continue to try again.' });
            throw e;
          }
          quizSaved.current = true;
        }
        const item = quizQueue.current.shift();
        setQuizLeft(quizQueue.current.length);
        if (!item) {
          setCurrent(null);
          setPhase({ kind: 'done', nextDue: null, held: 0 });
          return;
        }
        if (item.kind === 'sentence') {
          setCurrent({ point: item.point, sentence: true, example: item.point.examples[0], shownAt: Date.now() });
          setInput('');
          setPhase({ kind: 'answering' });
          return;
        }
        setCurrent({ point: item.point, example: item.example, retry: item.retry, shownAt: Date.now() });
        setInput('');
        setPhase({ kind: 'answering' });
        inputRef.current?.focus();
        return;
      }
      let q = rest;
      if (q.length === 0) {
        const all = (await getAllCards(db)).filter((c) => getPoint(c.grammar_id));
        const now = Date.now();
        const today = todaysReviews(all, now, { maxPerDay: maxPerDay.current, onlyIds: onlySet.current });
        q = today.queue;
        if (q.length === 0) {
          const pool = onlySet.current ? all.filter((c) => onlySet.current!.has(c.grammar_id)) : all;
          setQueue([]);
          setCurrent(null);
          // Today's set is done, so the next one is on a later day.
          setPhase({ kind: 'done', nextDue: nextDueAt(pool, startOfNextLocalDay(now) - 1), held: today.held });
          return;
        }
      }
      const [head, ...tail] = q;
      await present(head, tail);
    },
    [db, present],
  );

  useEffect(() => {
    advance([]);
  }, [advance]);

  // Coming back to an idle Review tab: check whether anything new is due.
  useFocusEffect(
    useCallback(() => {
      if (phase.kind === 'done' && !quizRef.current) advance([]);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [phase.kind]),
  );

  const onChangeText = (text: string) => {
    if (phase.kind !== 'answering') return; // input is frozen while showing the result
    setInput(settings.romajiInput ? convertRomajiInput(text) : text);
  };

  /** Nothing was graded after all (a failed read or save): let the same card be submitted again. */
  const allowRegrade = (e: unknown): never => {
    gradedFor.current = null;
    throw e;
  };

  const submit = async () => {
    if (!current || current.sentence || busy.current) return;
    if (phase.kind === 'result') return next();
    if (phase.kind !== 'answering' || gradedFor.current === current) return;
    const answer = settings.romajiInput ? finalizeInput(input) : input.trim();
    const result = checkAnswer(answer, current.example);
    if (result.kind === 'empty') return;
    if (result.kind !== 'correct' && result.kind !== 'wrong' && isRetry(result)) {
      setInput(answer);
      setPhase({ kind: 'answering', retry: result });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    busy.current = true;
    gradedFor.current = current;
    try {
      const correct = result.kind === 'correct';
      const now = Date.now();
      if (!current.card) {
        // Quiz: remember the answer; a first-try miss is asked again at the end.
        quizAnswers.current.push({ pointId: current.point.id, exampleId: current.example.id, correct, retry: !!current.retry, at: now });
        // The missed sentence comes back after the other cloze items, before any sentence item.
        if (!correct && !current.retry) quizQueue.current.splice(firstSentence(quizQueue.current), 0, { kind: 'cloze', point: current.point, example: current.example, retry: true });
        setQuizLeft(quizQueue.current.length);
        setInput(answer);
        setPhase({ kind: 'result', correct, answer, logId: quizAnswers.current.length });
        if (!current.retry) setSummary((s) => ({ ...s, reviewed: s.reviewed + 1, correct: s.correct + (correct ? 1 : 0) }));
        comboBefore.current = combo;
        setCombo(correct ? combo + 1 : 0);
        Haptics.notificationAsync(correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
        playSound(correct ? 'correct' : 'wrong');
        return;
      }
      // Grade the card as it is now: the queue's copy is from when it was built, and the
      // point may have been paused, reset or reviewed elsewhere since.
      const fresh = await getCard(db, current.card.grammar_id).catch(allowRegrade);
      if (!fresh || fresh.suspended) {
        await advance(queue).catch(allowRegrade);
        return;
      }
      const graded = gradeCard({ card: fresh, correct, now, exampleId: current.example.id, answer, durationMs: now - current.shownAt });
      const logId = await saveReview(db, graded.card, graded.log, correct).catch(allowRegrade);
      if (!logId) {
        // Reset while saving: nothing was saved.
        await advance(queue).catch(allowRegrade);
        return;
      }
      // A miss goes to the end, after the other misses, and keeps coming back until it's right.
      const requeued = !correct;
      if (requeued) setQueue((q) => [...q, graded.card]);
      setInput(answer);
      setPhase({ kind: 'result', correct, answer, logId, requeued });
      setSummary((s) => ({ ...s, reviewed: s.reviewed + 1, correct: s.correct + (correct ? 1 : 0) }));
      comboBefore.current = combo;
      setCombo(correct ? combo + 1 : 0);
      Haptics.notificationAsync(correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
      playSound(correct ? 'correct' : 'wrong');
      refresh();
    } finally {
      busy.current = false;
    }
  };

  const undo = async () => {
    if (phase.kind !== 'result' || !current || busy.current) return;
    busy.current = true;
    try {
      if (!current.card) {
        const a = quizAnswers.current.pop();
        if (a && !a.correct && !a.retry) quizQueue.current.splice(firstSentence(quizQueue.current) - 1, 1);
        setQuizLeft(quizQueue.current.length);
        setCurrent({ ...current, shownAt: Date.now() });
        if (!current.retry) setSummary((s) => ({ ...s, reviewed: s.reviewed - 1, correct: s.correct - (phase.correct ? 1 : 0) }));
      } else {
        if (phase.requeued) setQueue((q) => q.slice(0, -1));
        const restored = await undoReview(db, phase.logId);
        if (restored) setCurrent({ ...current, card: restored, shownAt: Date.now() });
        setSummary((s) => ({ ...s, reviewed: s.reviewed - 1, correct: s.correct - (phase.correct ? 1 : 0) }));
      }
      gradedFor.current = null;
      setCombo(comboBefore.current);
      setInput(phase.answer);
      setPhase({ kind: 'answering' });
      Haptics.selectionAsync();
      if (current.card) refresh();
      inputRef.current?.focus();
    } finally {
      busy.current = false;
    }
  };

  const next = async () => {
    if (busy.current || leftFrom.current === current) return;
    busy.current = true;
    leftFrom.current = current;
    try {
      await advance(queue);
    } catch (e) {
      leftFrom.current = null;
      if (__DEV__) console.warn('Moving to the next item failed:', e);
    } finally {
      busy.current = false;
    }
  };

  useEffect(() => {
    if (phase.kind === 'done' && onFinished) onFinished(summary);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase.kind]);

  // Browser keys: Enter moves on from a result (as Continue does), Escape closes the session.
  useKeys({ Enter: phase.kind === 'result' && !current?.sentence ? () => void next() : undefined, Escape: onClose });

  const closeButton = onClose ? (
    <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={closeLabel} hitSlop={8} style={styles.close}>
      <Icon name="close" size={22} color={colors.textFaint} strokeWidth={2.4} />
    </Pressable>
  ) : null;

  if (phase.kind === 'loading') return <View style={{ flex: 1, backgroundColor: colors.background }}>{closeButton && <View style={styles.closeRow}>{closeButton}</View>}</View>;
  if (phase.kind === 'done' || !current) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {closeButton && <View style={styles.closeRow}>{closeButton}</View>}
        {emptyState?.(phase.kind === 'done' ? phase.nextDue : null, summary, phase.kind === 'done' ? phase.held : 0)}
      </View>
    );
  }

  const { example, point } = current;
  const remaining = (quiz ? quizLeft : queue.length) + (phase.kind === 'result' ? 0 : 1);
  const result = phase.kind === 'result' ? phase : null;
  const retry = phase.kind === 'answering' ? phase.retry : undefined;
  const inputBorder = retry ? colors.notice : input ? colors.accentInk : colors.borderStrong;
  const done = summary.reviewed + sentencesDone;
  const line = lines[point.level] ?? lines.N5;

  const topRow = (
    <View style={[styles.topRow, !onClose && { paddingLeft: 20 }]}>
      {closeButton}
      <View style={{ flex: 1 }}>
        <ProgressBar value={done / Math.max(1, done + remaining)} height={14} color={colors.correct} />
      </View>
      <View style={styles.combo} accessibilityLabel={`${combo} correct in a row`}>
        <Icon name="flame" size={combo > 0 ? 22 : 20} color={combo > 0 ? colors.flame : colors.textFaint} filled cutout={combo > 0 ? '#FFD27A' : colors.background} />
        <T variant="heading" color={combo > 0 ? colors.flameText : colors.textFaint} style={{ fontSize: 17, lineHeight: 22 }} jp={false}>
          {combo}
        </T>
      </View>
    </View>
  );
  const chipRow = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={[styles.levelChip, { backgroundColor: line.soft }]}>
        <T variant="small" color={line.ink} style={{ fontSize: 12, lineHeight: 16, fontWeight: '800' }} jp={false}>
          {point.level}
        </T>
      </View>
      <T variant="small" style={{ fontSize: 14, lineHeight: 20 }}>
        {current.retry ? 'Try again · ' : ''}
        {remaining} left
      </T>
    </View>
  );

  if (current.sentence) {
    return (
      <KeyboardAvoidView style={{ flex: 1, backgroundColor: colors.background }}>
        {topRow}
        <SentenceWriter
          key={point.id}
          point={point}
          source="lesson"
          embedded
          header={chipRow}
          bottomInset={bottomInset}
          onDone={(r) => {
            setSentencesDone((n) => n + 1);
            if (r?.verdict === 'correct') setSummary((s) => ({ ...s, sentencesCorrect: s.sentencesCorrect + 1 }));
            next();
          }}
        />
      </KeyboardAvoidView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior="padding">
      {topRow}
      <ScrollView contentContainerStyle={[quizDockStyles.scroll, { paddingHorizontal: side }]} keyboardShouldPersistTaps="handled">
        {chipRow}

        <View style={{ gap: 14, paddingTop: spacing.sm }}>
          <View style={styles.sentenceRow}>
            <View style={{ flex: 1 }}>
              <ClozeSentence example={example} state={result ? (result.correct ? 'correct' : 'wrong') : 'empty'} typed={result ? undefined : input.trim()} size={30} />
            </View>
            {/* Only once answered: hearing it first would give the answer away. */}
            {result && <SpeakButton text={example.japanese} id={`review-${example.id}`} size={40} />}
          </View>
          <T variant="body" color={colors.textMuted}>
            {example.english}
          </T>
        </View>

        {!result && (
          <View style={styles.hint}>
            <Icon name="hint" size={18} color={colors.notice} />
            <T variant="small" style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>
              Hint: {example.hint ?? point.meaning}
            </T>
          </View>
        )}

        {retry && (
          <View style={styles.hint}>
            <Icon name="info" size={18} color={colors.notice} />
            <T variant="body" color={colors.notice} style={{ flex: 1, fontSize: 15, lineHeight: 22, fontWeight: '700' }}>
              {retryMessage(retry)}
            </T>
          </View>
        )}
      </ScrollView>

      {/*
        One tray for typing and the verdict. The input stays mounted (and focused) through the
        result, so the keyboard doesn't drop and come back between cards: the tray takes the
        result colour, the verdict grows out of its top, and Check turns into Continue.
      */}
      <QuizDock tone={result ? (result.correct ? 'correct' : 'wrong') : 'idle'} keyboardShown={keyboardShown} bottomInset={bottomInset}>
        {result && (
          <QuizVerdict
            key={phase.kind === 'result' ? phase.logId : 0}
            kind={result.correct ? 'correct' : 'wrong'}
            action={{ label: 'Undo', accessibilityHint: 'Take back this answer and try again', onPress: undo }}
          >
            {!result.correct && (
              <T variant="body" style={{ fontSize: 18, lineHeight: 26, fontWeight: '700' }} holdable>
                {`Answer: ${example.accepted_answers.join(' / ')}`}
              </T>
            )}
            <Pressable
              onPress={() => router.push(`/grammar/${point.id}?view=1`)}
              accessibilityRole="link"
              hitSlop={8}
              style={({ pressed }) => [styles.pointLink, { opacity: pressed ? 0.6 : 1 }]}
            >
              <T variant="body" color={result.correct ? colors.correctText : colors.wrongText} style={{ flexShrink: 1, fontSize: 15, lineHeight: 22, fontWeight: '700' }}>
                {point.title} · {point.meaning}
              </T>
              <Icon name="chevronRight" size={14} color={result.correct ? colors.correctText : colors.wrongText} strokeWidth={2.8} />
            </Pressable>
          </QuizVerdict>
        )}
        <View style={quizDockStyles.composer}>
          <TextInput
            ref={inputRef}
            value={input}
            onChangeText={onChangeText}
            onSubmitEditing={submit}
            submitBehavior="submit"
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            spellCheck={false}
            importantForAutofill="no"
            returnKeyType={result ? 'next' : 'done'}
            placeholder={settings.romajiInput ? 'Kana or romaji' : 'Your answer'}
            maxFontSizeMultiplier={maxFontScale(22)}
            placeholderTextColor={colors.textFaint}
            style={[
              quizDockStyles.input,
              result
                ? { color: result.correct ? colors.correctText : colors.wrongText, borderColor: `${result.correct ? colors.correct : colors.wrong}55`, backgroundColor: colors.surface }
                : { color: colors.text, borderColor: inputBorder, backgroundColor: colors.surface },
              { fontFamily: FONTS.jpBold },
            ]}
            accessibilityLabel={result ? `Your answer: ${result.answer}` : 'Answer'}
          />
          <Button
            label={result ? 'Continue' : 'Check'}
            kind={result && !result.correct ? 'danger' : 'success'}
            onPress={submit}
            disabled={!result && !input.trim()}
            style={quizDockStyles.action}
          />
        </View>
      </QuizDock>
    </KeyboardAvoidingView>
  );
}

/** Bottom padding for screens without a tab bar under the footer. */
export function useFooterInset(): number {
  return useSafeAreaInsets().bottom;
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingLeft: spacing.sm, paddingRight: 20, paddingTop: spacing.xs },
  closeRow: { paddingHorizontal: spacing.sm, paddingTop: spacing.xs },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  combo: { flexDirection: 'row', alignItems: 'center', gap: 3, minWidth: 36 },
  levelChip: { minHeight: 24, paddingHorizontal: 9, borderRadius: 999, justifyContent: 'center' },
  sentenceRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  hint: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pointLink: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
});
