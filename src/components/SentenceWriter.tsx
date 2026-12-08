import * as Haptics from 'expo-haptics';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { QuizDock, quizDockStyles, QuizVerdict, useKeyboardShown, type DockTone, type VerdictKind } from '@/components/QuizDock';
import { Button, ProgressBar, T } from '@/components/ui';
import type { GrammarPoint } from '@/content/types';
import { getKv, setKv } from '@/db/repo';
import { convertRomajiInput, finalizeInput } from '@/review/kanaInput';
import { addReport } from '@/sentence/beta';
import { getGrader, nativeGraderAvailable, type GradeResult } from '@/sentence/grader';
import { hintFor } from '@/sentence/hints';
import { checkForModelUpdate, downloadModel, ensureModelLoaded, modelSizeDisplayMb, useModelState } from '@/sentence/model';
import { pointConfig } from '@/sentence/precheck';
import { saveAttempt, type AttemptSource } from '@/sentence/repo';
import { playSound } from '@/sound/sounds';
import { useApp } from '@/state/AppProvider';
import { FONTS, radius, spacing } from '@/theme/colors';

/** Shorten a point's meaning to its core gloss for the one-line prompt. */
function shortMeaning(meaning: string): string {
  return meaning.split(' — ')[0].trim();
}

/**
 * "Write it in a sentence": the learner writes a sentence with `point`, it's checked on the
 * phone and saved. `onDone` gets the verdict when they move on (Continue or Skip).
 * Matches the cloze quiz layout: prompt in a ScrollView, input and verdict in a bottom dock
 * directly above the keyboard so the keyboard stays up between check and retry.
 */
export function SentenceWriter({
  point,
  source,
  onDone,
  embedded: _embedded = false,
  header,
  bottomInset = 0,
}: {
  point: GrammarPoint;
  source: AttemptSource;
  onDone: (result: GradeResult | null) => void;
  embedded?: boolean;
  /** Optional status row above the prompt (e.g. level chip and remaining count inside ReviewSession). */
  header?: ReactNode;
  /** Extra space below the dock when no tab bar sits under it (ignored while the keyboard is up). */
  bottomInset?: number;
}) {
  const db = useSQLiteContext();
  const { colors, settings, refresh } = useApp();
  const [text, setText] = useState('');
  const [result, setResult] = useState<GradeResult | null>(null);
  const [resultKey, setResultKey] = useState(0);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState(false);
  const [reported, setReported] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const busy = useRef(false);
  const skippedOnFail = useRef(false);
  const keyboardShown = useKeyboardShown();
  const model = useModelState();
  const hasNative = nativeGraderAvailable();
  const { sentencePracticeEnabled, graderAutoDownload } = settings;

  useEffect(() => {
    if (!hasNative) return;
    ensureModelLoaded(db).catch(() => undefined);
    checkForModelUpdate(db, { sentencePracticeEnabled, graderAutoDownload }).catch(() => undefined);
  }, [db, hasNative, sentencePracticeEnabled, graderAutoDownload]);

  useEffect(() => {
    if (hasNative && source === 'lesson' && model.status === 'failed' && !skippedOnFail.current) {
      skippedOnFail.current = true;
      onDone(null);
    }
  }, [hasNative, source, model.status, onDone]);

  if (hasNative && model.status === 'failed') {
    if (source === 'lesson') return null;
    return (
      <View style={styles.unavailable}>
        <T variant="body" jp={false}>
          Sentence checking isn&apos;t available on this device right now.
        </T>
        <Button label="Done" kind="ghost" onPress={() => onDone(null)} />
      </View>
    );
  }

  const needsDownload = hasNative && (model.status === 'not_downloaded' || (model.status === 'idle' && !model.installedVersion));
  const isDownloading = hasNative && model.status === 'downloading';
  const isLoadingModel = hasNative && (model.status === 'loading' || (model.status === 'idle' && Boolean(model.installedVersion)));
  const modelReady = !hasNative || model.status === 'ready';

  const onChangeText = (nextText: string) => {
    // Freeze the input once the sentence is accepted; editing a wrong/unsure sentence retries right away.
    if (result?.verdict === 'correct') return;
    setText(settings.romajiInput ? convertRomajiInput(nextText) : nextText);
    if (result) setResult(null);
    if (checkError) setCheckError(false);
  };

  const check = async () => {
    if (!modelReady || busy.current || text.trim().length === 0) return;
    busy.current = true;
    setChecking(true);
    setCheckError(false);
    try {
      const submitted = settings.romajiInput ? finalizeInput(text) : text.trim();
      const r = await getGrader().grade(point.id, submitted);
      await saveAttempt(db, {
        grammar_id: point.id,
        sentence: r.sentence,
        verdict: r.verdict,
        error_type: r.errorType,
        source,
        model_version: r.modelVersion,
        created_at: Date.now(),
      });
      setText(r.sentence);
      setResult(r);
      setResultKey((k) => k + 1);
      setReported(false);
      if (r.verdict === 'correct') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        playSound('correct');
      } else if (r.verdict === 'incorrect') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
        playSound('wrong');
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
      }
      await refresh();
    } catch (e) {
      if (__DEV__) console.warn('Sentence check failed:', e);
      setCheckError(true);
    } finally {
      busy.current = false;
      setChecking(false);
    }
  };

  const submit = () => {
    if (result) {
      onDone(result);
      return;
    }
    void check();
  };

  const retry = () => {
    setResult(null);
    Haptics.selectionAsync().catch(() => undefined);
    inputRef.current?.focus();
  };

  // Kept on the phone only (meta.grader_reports); it doesn't award the ✓.
  const report = async () => {
    if (!result) return;
    const meta = await getKv(db, 'meta');
    await setKv(
      db,
      'meta',
      'grader_reports',
      addReport(meta.grader_reports, {
        pointId: point.id,
        sentence: result.sentence,
        p: result.p ?? null,
        errorType: result.errorType,
        modelVersion: result.modelVersion,
        at: Date.now(),
      }),
    );
    setReported(true);
  };

  const gloss = shortMeaning(point.meaning);
  const glossPeriod = /[.!?…]["”']?$/.test(gloss) ? '' : '.';

  const dockTone: DockTone = !result ? 'idle' : result.verdict === 'correct' ? 'correct' : result.verdict === 'incorrect' ? 'wrong' : 'unsure';
  const verdictKind: VerdictKind | null = !result ? null : result.verdict === 'correct' ? 'correct' : result.verdict === 'incorrect' ? 'wrong' : 'unsure';
  const verdictInk = verdictKind === 'correct' ? colors.correctText : verdictKind === 'wrong' ? colors.wrongText : colors.notice;
  const inputBorder = text ? colors.accentInk : colors.borderStrong;

  const feedbackText = result
    ? result.verdict === 'correct'
      ? (pointConfig(point.id)?.accept_note ?? `Nice, that's a natural use of ${point.title}.`)
      : result.verdict === 'incorrect'
        ? hintFor(point.id, result.errorType ?? 'ungrammatical')
        : "I couldn't check this one confidently. Try a simpler sentence?"
    : '';

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={quizDockStyles.scroll} keyboardShouldPersistTaps="handled">
        {header && (
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>{header}</View>
            {!result && (
              <Pressable
                onPress={() => onDone(null)}
                accessibilityRole="button"
                accessibilityLabel="Skip for now"
                hitSlop={10}
                style={({ pressed }) => [styles.skipLink, { opacity: pressed ? 0.5 : 1 }]}
              >
                <T variant="small" color={colors.textFaint} style={{ fontSize: 14, fontWeight: '700' }} jp={false}>
                  Skip
                </T>
              </Pressable>
            )}
          </View>
        )}

        <View style={{ gap: 14, paddingTop: spacing.sm }}>
          <T variant="title" style={styles.title} jp={false}>
            Write it in a sentence
          </T>
          <T variant="body" color={colors.textMuted}>
            {'Use '}
            <T variant="body" color={colors.text} style={{ fontWeight: '800' }}>
              {point.title}
            </T>
            {` — ${gloss}${glossPeriod}`}
          </T>
        </View>

        {needsDownload && (
          <View style={[styles.banner, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <T variant="small" color={colors.text} jp={false}>
              {`Checking sentences needs a ${modelSizeDisplayMb(model)} MB download.`}
            </T>
            {model.downloadError ? (
              <T variant="small" color={colors.wrongText} jp={false}>
                {model.downloadError}
              </T>
            ) : null}
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button label="Skip" kind="ghost" small onPress={() => onDone(null)} style={{ flex: 1 }} />
              <Button label="Download" small onPress={() => downloadModel(db)} style={{ flex: 2 }} />
            </View>
          </View>
        )}

        {isDownloading && (
          <View style={{ gap: spacing.xs }}>
            <T variant="small" color={colors.textMuted} jp={false}>
              {`Downloading checker… ${Math.round(model.progress * 100)}%`}
            </T>
            <ProgressBar value={model.progress} height={6} color={colors.accent} />
          </View>
        )}

        {isLoadingModel && (
          <T variant="small" color={colors.textMuted} jp={false}>
            Getting checker ready…
          </T>
        )}

        {checkError && (
          <View style={styles.noticeRow}>
            <Icon name="info" size={18} color={colors.wrongText} />
            <T variant="small" color={colors.wrongText} style={{ flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '700' }} jp={false}>
              Sentence checking isn&apos;t available on this device right now.
            </T>
          </View>
        )}
      </ScrollView>

      <QuizDock tone={dockTone} keyboardShown={keyboardShown} bottomInset={bottomInset}>
        {result && verdictKind && (
          <QuizVerdict
            key={resultKey}
            kind={verdictKind}
            action={
              result.verdict !== 'correct'
                ? {
                    label: 'Try again',
                    accessibilityHint: 'Edit your sentence and check again',
                    onPress: retry,
                  }
                : undefined
            }
          >
            <T variant="body" color={verdictInk} style={styles.feedbackText} jp={false}>
              {feedbackText}
            </T>
            {result.verdict === 'incorrect' &&
              (reported ? (
                <T variant="small" color={colors.wrongText} style={{ opacity: 0.8 }} jp={false}>
                  Thanks, saved for the next version of the checker.
                </T>
              ) : (
                <Pressable
                  onPress={report}
                  accessibilityRole="button"
                  accessibilityLabel="Report a wrong result"
                  hitSlop={8}
                  style={({ pressed }) => [styles.reportLink, { opacity: pressed ? 0.6 : 1 }]}
                >
                  <T variant="small" color={colors.wrongText} style={{ fontWeight: '700', textDecorationLine: 'underline' }} jp={false}>
                    Report a wrong result
                  </T>
                </Pressable>
              ))}
          </QuizVerdict>
        )}

        <View style={quizDockStyles.composer}>
          <TextInput
            ref={inputRef}
            value={text}
            onChangeText={onChangeText}
            onSubmitEditing={submit}
            submitBehavior="submit"
            autoFocus={!needsDownload}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            spellCheck={false}
            importantForAutofill="no"
            returnKeyType={result ? 'next' : 'done'}
            placeholder={settings.romajiInput ? 'Kana or romaji' : 'Your sentence'}
            placeholderTextColor={colors.textFaint}
            style={[
              quizDockStyles.input,
              styles.sentenceInput,
              result
                ? {
                    color: verdictInk,
                    borderColor: `${result.verdict === 'correct' ? colors.correct : result.verdict === 'incorrect' ? colors.wrong : colors.gold}55`,
                    backgroundColor: colors.surface,
                  }
                : { color: colors.text, borderColor: inputBorder, backgroundColor: colors.surface },
              { fontFamily: FONTS.jpBold },
            ]}
            accessibilityLabel={result ? `Your sentence: ${result.sentence}` : 'Your sentence'}
          />
          <Button
            label={result ? 'Continue' : 'Check'}
            kind={result ? (result.verdict === 'correct' ? 'success' : result.verdict === 'incorrect' ? 'danger' : 'primary') : 'success'}
            loading={checking}
            onPress={submit}
            disabled={!result && (!modelReady || text.trim().length === 0)}
            style={quizDockStyles.action}
          />
        </View>
      </QuizDock>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  skipLink: { minHeight: 32, justifyContent: 'center', paddingLeft: spacing.sm },
  title: { fontSize: 26, lineHeight: 34 },
  banner: { borderWidth: 2, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  feedbackText: { fontSize: 15, lineHeight: 21 },
  reportLink: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  sentenceInput: { fontSize: 18, paddingHorizontal: 14 },
  unavailable: { flex: 1, paddingHorizontal: 20, paddingTop: spacing.lg, gap: spacing.md },
});
