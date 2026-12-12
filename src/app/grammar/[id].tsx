import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FuriganaToggle, LessonContent } from '@/components/LessonContent';
import { LessonFlow } from '@/components/LessonFlow';
import { Mascot } from '@/components/Mascot';
import { MoreMenu, ProgressCard, SentenceCard } from '@/components/PointProgress';
import { Button, T } from '@/components/ui';
import { getPoint } from '@/content/loader';
import { resetPoint, setSuspended } from '@/db/repo';
import { nativeGraderAvailable, sentencePracticeOn } from '@/sentence/grader';
import { useModelState } from '@/sentence/model';
import { getSentenceStatus, type SentenceStatus } from '@/sentence/repo';
import { pointProgress } from '@/srs/pointProgress';
import { todaysReviews } from '@/srs/queue';
import { useApp, useNow } from '@/state/AppProvider';
import { spacing } from '@/theme/colors';
import { useSidePadding } from '@/theme/layout';

export default function GrammarDetail() {
  const side = useSidePadding();
  // `view` opens the reference page even for a point not learned yet (from a quiz verdict or a related link).
  const { id, view } = useLocalSearchParams<{ id: string; view?: string }>();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { cardsById, refresh, colors, settings } = useApp();
  const model = useModelState();
  const [sentence, setSentence] = useState<SentenceStatus | null>(null);
  useFocusEffect(
    useCallback(() => {
      getSentenceStatus(db, id).then(setSentence);
    }, [db, id]),
  );
  const point = getPoint(id);
  const card = cardsById.get(id);
  // A point not learned yet opens as its lesson (read, then quiz) rather than a page with a
  // "learn" button, unless the page was asked for (`view`). Decided once, so the lesson stays
  // put when the quiz creates the card.
  const [lessonMode, setLessonMode] = useState(() => !!point && !card && !view);

  const now = useNow();

  // A reset deletes the point's sentences too, so re-read them whenever this point's card changes.
  useEffect(() => {
    getSentenceStatus(db, id).then(setSentence);
  }, [db, id, card]);

  if (!point) {
    return (
      <View style={{ padding: spacing.lg, gap: spacing.md, alignItems: 'center' }}>
        <Mascot size={96} mood="sad" />
        <T variant="body">Grammar point “{id}” was not found.</T>
      </View>
    );
  }

  if (lessonMode) return <LessonFlow batch={[point]} closeIcon="chevronLeft" />;

  const addToReviews = async () => {
    await setSuspended(db, point.id, false);
    await refresh();
  };

  const pauseReviews = async () => {
    await setSuspended(db, point.id, true);
    await refresh();
  };

  const reset = () =>
    Alert.alert('Reset this grammar point?', 'Its review history is deleted and it becomes a new lesson again.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: async () => {
          await resetPoint(db, point.id);
          await refresh();
        },
      },
    ]);

  // Due today (and learned before today): it can be reviewed from here, on its own. The progress
  // card says the same, as does the Line's due dot.
  const dueNow = !!card && !card.suspended && todaysReviews([card], now, { maxPerDay: settings.grammarMaxReviewsPerDay }).queue.length > 0;
  const progress = card ? pointProgress(card, now, dueNow) : null;
  const sentenceOn = !!card && sentencePracticeOn(settings, model.paused);

  return (
    <>
      <Stack.Screen
        options={{
          title: point.title,
          headerRight: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <FuriganaToggle />
              {card ? (
                <MoreMenu
                  items={[
                    card.suspended ? { label: 'Add to reviews', onPress: addToReviews } : { label: 'Pause reviews', onPress: pauseReviews },
                    { label: 'Reset progress…', onPress: reset, destructive: true },
                  ]}
                />
              ) : null}
            </View>
          ),
        }}
      />
      <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ paddingHorizontal: side, paddingTop: spacing.md, paddingBottom: insets.bottom + spacing.xxl }}>
        <LessonContent
          point={point}
          hideEnglish
          afterHeader={
            progress ? (
              <View style={{ gap: spacing.md }}>
                <ProgressCard progress={progress} onAddToReviews={addToReviews} />
                {dueNow && <Button label={`Review ${point.title} now`} kind="success" onPress={() => router.push({ pathname: '/review', params: { id: point.id } })} />}
              </View>
            ) : (
              <Button label="Learn this now" onPress={() => setLessonMode(true)} />
            )
          }
          afterExamples={
            sentenceOn ? (
              <SentenceCard
                pointId={point.id}
                title={point.title}
                status={sentence}
                now={now}
                unavailable={nativeGraderAvailable() && model.status === 'failed'}
                onWrite={() => router.push(`/sentence/${point.id}`)}
              />
            ) : null
          }
        />
      </ScrollView>
    </>
  );
}
