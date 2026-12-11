import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Celebration } from '@/components/Celebration';
import { NextUp } from '@/components/DayPlan';
import { Icon } from '@/components/Icon';
import { LessonFlow } from '@/components/LessonFlow';
import { Button, T } from '@/components/ui';
import { curriculum, getPoint } from '@/content/loader';
import type { GrammarPoint } from '@/content/types';
import { lessonsLearnedToday, nextLessonBatch } from '@/srs/lessons';
import { useApp } from '@/state/AppProvider';
import { spacing } from '@/theme/colors';

/**
 * Today's lesson: read each new point (1–2 a day by default), then a short quiz of a
 * few sentences per point (see LessonFlow). `?id=` teaches one specific point;
 * `?extra=1` teaches one more point after the daily goal is met. A single new point
 * opened from the grammar list is taught on its own grammar page instead.
 */
export default function Lessons() {
  const insets = useSafeAreaInsets();
  const { id, extra } = useLocalSearchParams<{ id?: string; extra?: string }>();
  const { colors, cards, settings } = useApp();

  // Freeze the batch when the screen opens so it doesn't shift as cards are created.
  const [batch] = useState<GrammarPoint[]>(() => {
    const learned = new Set(cards.map((c) => c.grammar_id));
    if (id) {
      const p = getPoint(id);
      return p && !learned.has(p.id) ? [p] : [];
    }
    if (extra) return curriculum.filter((p) => !learned.has(p.id)).slice(0, 1);
    return nextLessonBatch(curriculum, learned, lessonsLearnedToday(cards.map((c) => c.learned_at), Date.now()), settings.dailyNewGrammar);
  });

  if (batch.length > 0) return <LessonFlow batch={batch} />;

  const anyLeft = curriculum.some((p) => !cards.some((c) => c.grammar_id === p.id));
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Close lessons" hitSlop={8} style={styles.close}>
          <Icon name="close" size={22} color={colors.textFaint} strokeWidth={2.4} />
        </Pressable>
        <T variant="small" style={{ flex: 1, fontWeight: '700' }} jp={false}>
          Lessons
        </T>
      </View>
      <Celebration
        title={anyLeft ? 'Today’s grammar is learned' : 'Every point learned!'}
        subtitle={anyLeft ? 'A little every day sticks best. Tomorrow brings the next stations, and reviews keep today’s fresh.' : 'You’ve finished the whole curriculum. Reviews keep it all fresh.'}
        mood="cheer"
      >
        <NextUp from="learn" />
        {anyLeft && <Button label="Learn one more anyway" kind="ghost" onPress={() => router.replace({ pathname: '/lessons', params: { extra: '1' } })} />}
      </Celebration>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingLeft: spacing.sm, paddingRight: 20, paddingBottom: spacing.sm },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
