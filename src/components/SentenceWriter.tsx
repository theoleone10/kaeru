import * as Haptics from 'expo-haptics';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { QuizDock, QuizVerdict, useKeyboardShown, type DockTone, type VerdictKind } from '@/components/QuizDock';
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
import { maxFontScale } from '@/theme/textScale';
import { FONTS, radius, spacing } from '@/theme/colors';
import { useSidePadding } from '@/theme/layout';

/** Shorten a point's meaning to its core gloss for the one-line prompt. */
function shortMeaning(meaning: string): string {
  return meaning.split(' — ')[0].trim();
}

/**
 * "Write it in a sentence": the learner writes a sentence with `point`, it's checked on the
 * phone and saved. `onDone` gets the verdict when they move on (Continue after a correct
 * sentence, "Try again later" after a wrong or unsure one, or Skip); Retry stays on the page.
 * The input stays fixed in the scrollable page content directly under the prompt, while
 * `QuizDock` sits above the keyboard with the Check button and the verdict after checking.
 */
export function SentenceWriter({
  point,
  source,
  onDone,
  embedded = false,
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
  const side = useSidePadding();
  const db = useSQLiteContext();
  const { colors, isDark, settings, refresh } = useApp();
  const [text, setText] = useState('');
  const [result, setResult] = useState<GradeResult | null>(null);
  const [resultKey, setResultKey] = useState(0);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState(false);
  const [reported, setReported] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const scrollRef = useRef<ScrollView>(null);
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
      <View style={[styles.unavailable, { paddingHorizontal: side }]}>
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
    const clean = nextText.replace(/[\r\n]+/g, '');
    setText(settings.romajiInput ? convertRomajiInput(clean) : clean);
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
    scrollRef.current?.scrollTo({ y: 0, animated: true });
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
  const idleInputBorder = isDark ? colors.border : colors.borderStrong;
  const inputBorder = text ? colors.accentInk : idleInputBorder;
  const verdictBorder = result
    ? `${result.verdict === 'correct' ? colors.correct : result.verdict === 'incorrect' ? colors.wrong : colors.gold}88`
    : inputBorder;

  const feedbackText = result
    ? result.verdict === 'correct'
      ? (pointConfig(point.id)?.accept_note ?? `Nice, that's a natural use of ${point.title}.`)
      : result.verdict === 'incorrect'
        ? hintFor(point.id, result.errorType ?? 'ungrammatical')
        : "I couldn't check this one confidently. Try a simpler sentence?"
    : '';

  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1, minHeight: 0 }}
        contentContainerStyle={[styles.scroll, { paddingHorizontal: side }, !embedded && { paddingTop: spacing.md }]}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never"
      >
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
                <T variant="small" color={colors.textMuted} style={{ fontSize: 14, lineHeight: 20, fontWeight: '700' }} jp={false}>
                  Skip
                </T>
              </Pressable>
            )}
          </View>
        )}

        <View style={styles.prompt}>
          <T variant="heading" jp={false}>
            Write it in a sentence
          </T>
          <T variant="body" color={colors.textMuted}>
            {'Use '}
            <T variant="body" color={colors.text} style={{ fontWeight: '800' }} holdable>
              {point.title}
            </T>
            {` — ${gloss}${glossPeriod}`}
          </T>
        </View>

        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={onChangeText}
          onSubmitEditing={submit}
          submitBehavior="submit"
          multiline
          autoFocus={!needsDownload}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          importantForAutofill="no"
          returnKeyType={result ? 'next' : 'done'}
          placeholder={settings.romajiInput ? 'Kana or romaji' : 'Your sentence'}
          maxFontSizeMultiplier={maxFontScale(StyleSheet.flatten(styles.sentenceInput).fontSize)}
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.accentInk}
          style={[
            styles.sentenceInput,
            {
              color: result ? verdictInk : colors.text,
              borderColor: verdictBorder,
              backgroundColor: colors.surface,
              fontFamily: FONTS.jpBold,
            },
          ]}
          accessibilityLabel={result ? `Your sentence: ${result.sentence}` : 'Your sentence'}
        />

        {needsDownload && (
          <View style={[styles.banner, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <T variant="small" color={colors.text} style={styles.statusText} jp={false}>
              {`Checking sentences needs a ${modelSizeDisplayMb(model)} MB download.`}
            </T>
            {model.downloadError ? (
              <T variant="small" color={colors.wrongText} style={styles.statusText} jp={false}>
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
            <T variant="small" color={colors.textMuted} style={styles.statusText} jp={false}>
              {`Downloading checker… ${Math.round(model.progress * 100)}%`}
            </T>
            <ProgressBar value={model.progress} height={6} color={colors.accent} />
          </View>
        )}

        {isLoadingModel && (
          <T variant="small" color={colors.textMuted} style={styles.statusText} jp={false}>
            Getting checker ready…
          </T>
        )}

        {checkError && (
          <View style={styles.noticeRow}>
            <Icon name="info" size={18} color={colors.wrongText} />
            <T variant="body" color={colors.wrongText} style={styles.noticeText} jp={false}>
              Sentence checking isn&apos;t available on this device right now.
            </T>
          </View>
        )}
      </ScrollView>

      <QuizDock tone={dockTone} keyboardShown={keyboardShown} bottomInset={bottomInset}>
        {result && verdictKind && (
          <QuizVerdict key={resultKey} kind={verdictKind}>
            <T variant="body" color={verdictInk} style={styles.feedbackText} jp={false}>
              {feedbackText}
            </T>
            {result.verdict === 'incorrect' &&
              (reported ? (
                <T variant="small" color={colors.wrongText} style={[styles.statusText, { opacity: 0.8 }]} jp={false}>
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
                  <T variant="small" color={colors.wrongText} style={[styles.statusText, { fontWeight: '700', textDecorationLine: 'underline' }]} jp={false}>
                    Report a wrong result
                  </T>
                </Pressable>
              ))}
          </QuizVerdict>
        )}

        {result && result.verdict !== 'correct' ? (
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button label="Retry" kind={result.verdict === 'incorrect' ? 'danger' : 'primary'} onPress={retry} style={{ flex: 1 }} />
            <Button label="Try again later" kind="ghost" onPress={() => onDone(result)} style={{ flex: 1 }} />
          </View>
        ) : (
          <Button
            label={result ? 'Continue' : 'Check'}
            kind="success"
            onPress={submit}
            disabled={!result && (checking || !modelReady || text.trim().length === 0)}
          />
        )}
      </QuizDock>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingTop: spacing.lg, paddingBottom: 56, gap: spacing.lg, flexGrow: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 24 },
  skipLink: { justifyContent: 'center', paddingLeft: spacing.sm },
  prompt: { gap: spacing.xs },
  sentenceInput: {
    minHeight: 56,
    maxHeight: 132,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    fontSize: 19,
    lineHeight: 26,
    textAlignVertical: 'top',
  },
  banner: { borderWidth: 2, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  statusText: { fontSize: 14, lineHeight: 20 },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  noticeText: { flex: 1, fontSize: 15, lineHeight: 22, fontWeight: '700' },
  feedbackText: { fontSize: 15, lineHeight: 22 },
  reportLink: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  unavailable: { flex: 1, paddingHorizontal: 20, paddingTop: spacing.lg, gap: spacing.md },
});
