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
import { getPointStats, resetPoint, setSuspended, type PointStats } from '@/db/repo';
import { nativeGraderAvailable, sentencePracticeOn } from '@/sentence/grader';
import { useModelState } from '@/sentence/model';
import { getSentenceStatus, type SentenceStatus } from '@/sentence/repo';
import { pointProgress } from '@/srs/pointProgress';
import { useApp, useNow } from '@/state/AppProvider';
import { spacing } from '@/theme/colors';
import { useSidePadding } from '@/theme/layout';

export default function GrammarDetail() {
  const side = useSidePadding();
  const { id } = useLocalSearchParams<{ id: string }>();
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
  const [stats, setStats] = useState<PointStats | null>(null);
  // A point not learned yet opens as its lesson (read, then quiz) rather than a page with a
  // "learn" button. Decided once, so the lesson stays put when the quiz creates the card.
  const [lessonMode, setLessonMode] = useState(() => !!point && !card);

  const now = useNow();

  // Re-read stats whenever this point's card changes (e.g. after a review or reset).
  useEffect(() => {
    getPointStats(db, id).then(setStats);
    // A reset deletes the point's sentences too.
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

  const progress = card ? pointProgress(card, stats, now) : null;
  const details = card
    ? [
        { label: 'Reviews', value: String(stats?.reviews ?? 0) },
        { label: 'Memory strength', value: card.stability ? `${card.stability.toFixed(1)} days` : '—' },
        ...(card.learned_at > 0 ? [{ label: 'Learned', value: formatDay(card.learned_at, now) }] : []),
      ]
    : [];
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
          afterHeader={progress ? <ProgressCard progress={progress} details={details} onAddToReviews={addToReviews} /> : <Button label="Learn this now" onPress={() => setLessonMode(true)} />}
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

/** "Nov 2", with the year when it isn't this one. */
function formatDay(ts: number, now: number): string {
  const d = new Date(ts);
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', ...(d.getFullYear() !== new Date(now).getFullYear() ? { year: 'numeric' as const } : null) });
}
