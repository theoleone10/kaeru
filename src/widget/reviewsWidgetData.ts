import type { StoredCard } from '../srs/scheduler';
import { reviewCount } from '../srs/queue';
import { startOfNextLocalDay } from '../stats/dates';
import { computeStreak } from '../stats/streak';

/** What the Reviews due widget shows. Plain JSON: it's saved for the widget extension to read. */
export interface ReviewsWidgetProps {
  /** Grammar reviews left today. */
  reviews: number;
  /** Flashcards left today (new, learning and review cards across the top-level decks). */
  flashcards: number;
  /** Days in a row with a goal reached; 0 once it has lapsed. */
  streak: number;
  /** Whether today already counts for the streak. */
  goalMetToday: boolean;
}

export interface ReviewsWidgetEntry {
  date: Date;
  props: ReviewsWidgetProps;
}

/** How many coming midnights get their own entry: the widget stays right for this many days without the app. */
export const WIDGET_DAYS_AHEAD = 3;

/**
 * The widget's timeline: one entry for now, then one at each of the next few local midnights,
 * when today's set of reviews is drawn again (the same rules as the Today screen: everything
 * due before midnight, up to the daily maximum) and the streak either carries on or lapses.
 * Between midnights the count only changes when you study, and the app sends a new timeline then.
 * `flashcardsAt` gives the flashcard count at each entry's time (it needs the database).
 */
export function reviewsWidgetTimeline({
  now,
  cards,
  maxPerDay,
  goalDays,
  flashcardsAt,
  daysAhead = WIDGET_DAYS_AHEAD,
}: {
  now: number;
  cards: readonly StoredCard[];
  maxPerDay: number;
  goalDays: readonly string[];
  flashcardsAt: readonly number[];
  daysAhead?: number;
}): ReviewsWidgetEntry[] {
  return widgetEntryTimes(now, daysAhead).map((t, i) => {
    const streak = computeStreak(goalDays, t);
    return {
      date: new Date(t),
      props: { reviews: reviewCount(cards, t, maxPerDay), flashcards: flashcardsAt[i] ?? 0, streak: streak.days, goalMetToday: streak.goalMetToday },
    };
  });
}

/** The times `reviewsWidgetTimeline` makes entries for (to look up flashcard counts first). */
export function widgetEntryTimes(now: number, daysAhead = WIDGET_DAYS_AHEAD): number[] {
  const times = [now];
  for (let i = 0; i < daysAhead; i++) times.push(startOfNextLocalDay(times[times.length - 1]));
  return times;
}
