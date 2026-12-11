import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { getGoalDays } from '../stats/goalDays';
import { useApp } from '../state/AppProvider';
import type { Settings } from '../state/settings';
import type { StoredCard } from '../srs/scheduler';
import { reviewsWidget } from './ReviewsWidget';
import { reviewsWidgetTimeline } from './reviewsWidgetData';
import { widgetFrogUrls } from './widgetFrogs';

const DAY = 24 * 60 * 60 * 1000;

/** Work out the next few days of the Reviews due widget and hand them to iOS. */
export async function syncReviewsWidget(db: SQLiteDatabase, settings: Settings, cards: readonly StoredCard[]): Promise<void> {
  if (!reviewsWidget) return;
  const now = Date.now();
  const [goalDays, frogs] = await Promise.all([getGoalDays(db, now - 400 * DAY), widgetFrogUrls()]);
  reviewsWidget.updateTimeline(
    reviewsWidgetTimeline({ now, cards, maxPerDay: settings.grammarMaxReviewsPerDay, goalDays, frogUrl: (mood) => frogs[mood] }),
  );
}

/**
 * Keeps the Reviews due widget current: shortly after progress changes (a review, a lesson,
 * a restore or sync) and whenever the app goes to the background, which also catches
 * goals reached with flashcards or tracked time. iOS only; elsewhere there's no widget.
 */
export function useReviewsWidget(): void {
  const db = useSQLiteContext();
  const { settings, cards } = useApp();
  const latest = useRef({ settings, cards });
  useEffect(() => {
    latest.current = { settings, cards };
  }, [settings, cards]);

  const { grammarMaxReviewsPerDay } = settings;
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    // Debounced: a review session changes cards after every answer.
    const id = setTimeout(() => {
      syncReviewsWidget(db, latest.current.settings, latest.current.cards).catch((e) => console.warn('Could not update the widget', e));
    }, 2000);
    return () => clearTimeout(id);
  }, [db, cards, grammarMaxReviewsPerDay]);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') syncReviewsWidget(db, latest.current.settings, latest.current.cards).catch((e) => console.warn('Could not update the widget', e));
    });
    return () => sub.remove();
  }, [db]);
}
