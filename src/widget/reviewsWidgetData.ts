import type { StoredCard } from '../srs/scheduler';
import { todaysReviews } from '../srs/queue';
import { DAY_START_HOUR, dayKey, previousDay, startOfLocalDay, startOfNextLocalDay } from '../stats/dates';
import { computeStreak } from '../stats/streak';

/**
 * Where the day stands, which sets the widget's colour, frog and words:
 * - `due`: reviews are waiting (indigo).
 * - `risk`: it's late, today's goal isn't met and there's a streak to lose (flame orange, worried frog).
 * - `done`: today's goal is met and no reviews are left (green, cheering frog, asleep late at night).
 * - `clear`: no reviews today, but the goal isn't met yet, so a lesson would keep the streak going.
 */
export type ReviewsWidgetState = 'due' | 'risk' | 'done' | 'clear';

/** The frog's face for each moment. The pictures are copied into the App Group (widgetFrogs.ts). */
export type WidgetMood = 'happy' | 'think' | 'sad' | 'cheer' | 'sleep';

export interface WidgetDay {
  /** One-letter weekday, e.g. "M". */
  letter: string;
  /** Whether a daily goal was reached that day. */
  met: boolean;
}

/** What the Reviews due widget shows. Plain JSON: it's saved for the widget extension to read. */
export interface ReviewsWidgetProps {
  /** Grammar reviews left today. */
  reviews: number;
  /** Grammar reviews finished today. */
  done: number;
  /** Days in a row with a goal reached; 0 once it has lapsed. */
  streak: number;
  /** Whether today already counts for the streak. */
  goalMetToday: boolean;
  state: ReviewsWidgetState;
  mood: WidgetMood;
  /** The last seven days, today last. */
  week: WidgetDay[];
  /** File URL of the frog picture for `mood`, when the pictures are in the App Group. */
  frog?: string;
}

export interface ReviewsWidgetEntry {
  date: Date;
  props: ReviewsWidgetProps;
}

/** How many coming day starts (4 AM) get their own entry: the widget stays right for this many days without the app. */
export const WIDGET_DAYS_AHEAD = 3;
/** From this hour the frog starts to look at the clock when reviews are waiting. */
export const EVENING_HOUR = 18;
/** From this hour an unmet goal puts the streak at risk, and a finished day sends the frog to sleep. */
export const LATE_HOUR = 21;

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** The state and the frog's mood at time `t`. */
export function widgetMoment({ t, reviews, streak, goalMetToday }: { t: number; reviews: number; streak: number; goalMetToday: boolean }): {
  state: ReviewsWidgetState;
  mood: WidgetMood;
} {
  const clock = new Date(t).getHours();
  const hour = clock < DAY_START_HOUR ? clock + 24 : clock; // 1 AM is still the night before
  const late = hour >= LATE_HOUR;
  if (!goalMetToday && streak > 0 && late) return { state: 'risk', mood: 'sad' };
  if (reviews > 0) return { state: 'due', mood: hour >= EVENING_HOUR ? 'think' : 'happy' };
  if (goalMetToday) return { state: 'done', mood: late ? 'sleep' : 'cheer' };
  return { state: 'clear', mood: 'happy' };
}

/** The seven days up to and including the day of `t`. */
export function widgetWeek(goalDays: ReadonlySet<string>, t: number): WidgetDay[] {
  const days: WidgetDay[] = [];
  let cursor = t;
  for (let i = 0; i < 7; i++) {
    days.unshift({ letter: LETTERS[new Date(startOfLocalDay(cursor)).getDay()], met: goalDays.has(dayKey(cursor)) });
    cursor = previousDay(cursor);
  }
  return days;
}

/**
 * The widget's timeline: one entry for now, then entries at 6 PM and 9 PM (when the frog's mood
 * changes) and at each of the next few day starts (4 AM), when today's set of reviews is drawn
 * again (the same rules as the Today screen) and the streak either carries on or lapses.
 * Between those times the count only changes when you study, and the app sends a new timeline then.
 * `frogUrl` gives the picture for a mood, once the pictures are in the App Group.
 */
export function reviewsWidgetTimeline({
  now,
  cards,
  maxPerDay,
  goalDays,
  daysAhead = WIDGET_DAYS_AHEAD,
  frogUrl,
}: {
  now: number;
  cards: readonly StoredCard[];
  maxPerDay: number;
  goalDays: readonly string[];
  daysAhead?: number;
  frogUrl?: (mood: WidgetMood) => string | undefined;
}): ReviewsWidgetEntry[] {
  const goals = new Set(goalDays);
  return widgetEntryTimes(now, daysAhead).map((t) => {
    const streak = computeStreak(goals, t);
    const today = todaysReviews(cards, t, { maxPerDay, rng: () => 0 });
    const reviews = today.queue.length;
    const { state, mood } = widgetMoment({ t, reviews, streak: streak.days, goalMetToday: streak.goalMetToday });
    const frog = frogUrl?.(mood);
    return {
      date: new Date(t),
      props: {
        reviews,
        done: today.done,
        streak: streak.days,
        goalMetToday: streak.goalMetToday,
        state,
        mood,
        week: widgetWeek(goals, t),
        ...(frog ? { frog } : null),
      },
    };
  });
}

/** The local time `hour`:00 on the day of `dayStart` (DST-safe). */
function atHour(dayStart: number, hour: number): number {
  const d = new Date(dayStart);
  d.setHours(hour, 0, 0, 0);
  return d.getTime();
}

/**
 * The times `reviewsWidgetTimeline` makes entries for, in order: now, then 6 PM, 9 PM and
 * 4 AM (the new day) for today and each following day, up to the last of `daysAhead` day starts.
 */
export function widgetEntryTimes(now: number, daysAhead = WIDGET_DAYS_AHEAD): number[] {
  const times = [now];
  let day = startOfLocalDay(now);
  for (let i = 0; i < daysAhead; i++) {
    for (const hour of [EVENING_HOUR, LATE_HOUR]) {
      const t = atHour(day, hour);
      if (t > now) times.push(t);
    }
    day = startOfNextLocalDay(day);
    times.push(day);
  }
  return times;
}
