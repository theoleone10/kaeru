import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Celebration } from '@/components/Celebration';
import { NextUp } from '@/components/DayPlan';
import { ReviewSession } from '@/components/ReviewSession';
import { MilestonePopup } from '@/components/ShareMilestone';
import { useToday } from '@/daily/useToday';
import { shareMomentFor } from '@/share/milestones';
import { RatingPrompt } from '@/share/useRatingPrompt';
import { useApp } from '@/state/AppProvider';

function formatNext(ts: number | null, held: number): string {
  if (held > 0) return `That’s today’s maximum. ${held === 1 ? '1 more review waits' : `${held} more reviews wait`} for tomorrow.`;
  if (ts === null) return 'No reviews scheduled yet.';
  const d = new Date(ts);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (d.toDateString() === tomorrow.toDateString()) return 'Next reviews tomorrow.';
  return `Next reviews ${d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}.`;
}

/** Grammar reviews: today's set, misses at the end until they're right, then on to the rest of the plan. */
export default function Review() {
  const insets = useSafeAreaInsets();
  const { colors } = useApp();
  const { streak, loaded, plan } = useToday();
  // `?id=` reviews one stop on its own (from its stop page).
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [onlyIds] = useState(() => (id ? [id] : undefined));
  // Whether today already counted for the streak when the session opened: a streak
  // milestone is offered at the end only if these reviews are what reached it.
  const [metAtStart, setMetAtStart] = useState<boolean | null>(null);
  if (loaded && metAtStart === null) setMetAtStart(streak.goalMetToday);
  const share = shareMomentFor([], metAtStart === false ? streak : { days: streak.days, goalMetToday: false });

  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: colors.background }}>
      <ReviewSession
        onlyIds={onlyIds}
        onClose={() => router.back()}
        closeLabel="Close reviews"
        bottomInset={insets.bottom}
        emptyState={(nextDue, summary, held) =>
          summary.reviewed > 0 ? (
            <Celebration
              title="Reviews done!"
              subtitle={formatNext(nextDue, held)}
              confetti={summary.correct / summary.reviewed >= 0.8}
              sound="reviews"
              stats={[
                { label: 'Reviewed', value: String(summary.reviewed), tone: 'blue' },
                { label: 'Accuracy', value: `${Math.round((summary.correct / summary.reviewed) * 100)}%`, tone: 'green' },
              ]}
            >
              <NextUp from="review" />
              <MilestonePopup moment={share} dayDone={plan.allDone} loaded={loaded} />
              <RatingPrompt reviewed={summary.reviewed} correct={summary.correct} streakDays={streak.days} loaded={loaded} skip={!!share || plan.allDone} />
            </Celebration>
          ) : (
            <Celebration title="All caught up" subtitle={formatNext(nextDue, held)} mood="sleep">
              <NextUp from="review" />
            </Celebration>
          )
        }
      />
    </View>
  );
}
