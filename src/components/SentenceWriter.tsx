import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Button, Pill, ProgressBar, T } from '@/components/ui';
import type { GrammarPoint } from '@/content/types';
import { getKv, setKv } from '@/db/repo';
import { addReport } from '@/sentence/beta';
import { convertRomajiInput, finalizeInput } from '@/review/kanaInput';
import { getGrader, nativeGraderAvailable, type GradeResult } from '@/sentence/grader';
import { hintFor } from '@/sentence/hints';
import { checkForModelUpdate, downloadModel, ensureModelLoaded, modelSizeDisplayMb, useModelState } from '@/sentence/model';
import { pointConfig } from '@/sentence/precheck';
import { saveAttempt, type AttemptSource } from '@/sentence/repo';
import { useApp } from '@/state/AppProvider';
import { spacing } from '@/theme/colors';

/**
 * "Use it in a sentence": the learner writes a sentence with `point`, it's checked on the
 * phone and saved. `onDone` gets the verdict when they move on (Next, Later or Skip).
 * `embedded` drops the big heading, for use as a question inside the lesson quiz.
 */
export function SentenceWriter({ point, source, onDone, embedded = false }: { point: GrammarPoint; source: AttemptSource; onDone: (result: GradeResult | null) => void; embedded?: boolean }) {
  const db = useSQLiteContext();
  const { colors, settings, refresh } = useApp();
  const [text, setText] = useState('');
  const [result, setResult] = useState<GradeResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState(false);
  const [showIdea, setShowIdea] = useState(false);
  const [reported, setReported] = useState(false);
  const model = useModelState();
  const hasNative = nativeGraderAvailable();
  const skippedOnFail = useRef(false);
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

  // One of the point's prompts, picked once per mount.
  const [idea] = useState(() => {
    const prompts = pointConfig(point.id)?.sentence_prompts ?? [];
    return prompts[Math.floor(Math.random() * prompts.length)];
  });

  if (hasNative && model.status === 'failed') {
    if (source === 'lesson') return null;
    return (
      <View style={{ gap: spacing.md }}>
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

  const check = async () => {
    setChecking(true);
    setCheckError(false);
    try {
      const r = await getGrader().grade(point.id, finalizeInput(text));
      await saveAttempt(db, { grammar_id: point.id, sentence: r.sentence, verdict: r.verdict, error_type: r.errorType, source, model_version: r.modelVersion, created_at: Date.now() });
      setResult(r);
      setReported(false);
      await refresh();
    } catch (e) {
      if (__DEV__) console.warn('Sentence check failed:', e);
      setCheckError(true);
    } finally {
      setChecking(false);
    }
  };

  // Kept on the phone only (meta.grader_reports); it doesn't award the ✓.
  const report = async () => {
    if (!result) return;
    const meta = await getKv(db, 'meta');
    await setKv(db, 'meta', 'grader_reports', addReport(meta.grader_reports, { pointId: point.id, sentence: result.sentence, p: result.p ?? null, errorType: result.errorType, modelVersion: result.modelVersion, at: Date.now() }));
    setReported(true);
  };

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        {!embedded && <T variant="heading">Use it in a sentence</T>}
        <Pill label="BETA" tone="accent" />
      </View>
      <T variant="body">
        {point.title}: {point.meaning}
      </T>
      {point.structure[0] ? (
        <T variant="small" color={colors.textFaint}>
          {point.structure[0]}
        </T>
      ) : null}
      <T variant="body" jp={false}>{`Write your own sentence using ${point.title}.`}</T>
      {idea ? (
        showIdea ? (
          <T variant="small">{idea}</T>
        ) : (
          <Button label="Need an idea?" kind="ghost" onPress={() => setShowIdea(true)} />
        )
      ) : null}
      <TextInput
        value={text}
        onChangeText={(t) => {
          setText(settings.romajiInput ? convertRomajiInput(t) : t);
          if (result) setResult(null);
          if (checkError) setCheckError(false);
        }}
        multiline
        autoCorrect={false}
        autoCapitalize="none"
        placeholder="ここに文を書いてください"
        placeholderTextColor={colors.textFaint}
        accessibilityLabel="Your sentence"
        style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
      />
      {needsDownload ? (
        <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <T variant="body" jp={false}>
            {`Checking sentences needs a one-time ${modelSizeDisplayMb(model)} MB download.`}
          </T>
          {model.downloadError ? (
            <T variant="small" color={colors.wrongText} jp={false}>
              {model.downloadError}
            </T>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Skip for now" kind="ghost" onPress={() => onDone(null)} style={{ flex: 1 }} />
            <Button label="Download" onPress={() => downloadModel(db)} style={{ flex: 2 }} />
          </View>
        </View>
      ) : result ? (
        <View style={[styles.card, { borderColor: result.verdict === 'correct' ? colors.correctText : result.verdict === 'incorrect' ? colors.wrongText : colors.border }]}>
          <T variant="heading" color={result.verdict === 'correct' ? colors.correctText : result.verdict === 'incorrect' ? colors.wrongText : undefined} jp={false}>
            {result.verdict === 'correct' ? 'Correct ✓' : result.verdict === 'incorrect' ? 'Not quite' : 'Not sure'}
          </T>
          <T variant="body" jp={false}>
            {result.verdict === 'correct'
              ? (pointConfig(point.id)?.accept_note ?? `Nice, that's a natural use of ${point.title}.`)
              : result.verdict === 'incorrect'
                ? hintFor(point.id, result.errorType ?? 'ungrammatical')
                : "I couldn't check this one confidently. Try a simpler sentence?"}
          </T>
          {result.verdict === 'incorrect' ? (
            reported ? (
              <T variant="small" color={colors.textFaint} jp={false}>
                Thanks, saved for the next version of the checker.
              </T>
            ) : (
              <Pressable onPress={report} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
                <T variant="small" color={colors.accentInk} style={{ fontWeight: '700' }} jp={false}>
                  Report a wrong result
                </T>
              </Pressable>
            )
          ) : null}
          {result.verdict === 'correct' ? (
            <Button label="Next" onPress={() => onDone(result)} />
          ) : (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button label="Later" kind="ghost" onPress={() => onDone(result)} style={{ flex: 1 }} />
              <Button label="Try again" onPress={() => setResult(null)} style={{ flex: 2 }} />
            </View>
          )}
        </View>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {isDownloading ? <ProgressBar value={model.progress} height={8} color={colors.accent} /> : null}
          {checkError ? (
            <T variant="small" color={colors.wrongText} jp={false}>
              Sentence checking isn&apos;t available on this device right now.
            </T>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Skip for now" kind="ghost" onPress={() => onDone(null)} style={{ flex: 1 }} />
            <Button
              label={
                isDownloading
                  ? `Getting ready… ${Math.round(model.progress * 100)}%`
                  : isLoadingModel
                    ? 'Getting ready…'
                    : 'Check'
              }
              onPress={check}
              disabled={!modelReady || checking || text.trim().length === 0}
              style={{ flex: 2 }}
            />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 96, borderWidth: 2, borderRadius: 14, padding: 14, fontSize: 20, textAlignVertical: 'top' },
  card: { borderWidth: 2, borderRadius: 14, padding: 14, gap: spacing.sm },
});
