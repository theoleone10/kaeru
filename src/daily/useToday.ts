import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { useAnkiVersion } from '../anki/changes';
import { ALL_DECKS, ankiToday } from '../anki/repo';
import { curriculum } from '../content/loader';
import { passedKanaLessons } from '../kana/repo';
import { getActivityTimes } from '../db/repo';
import { lessonsLearnedToday } from '../srs/lessons';
import { todaysReviews } from '../srs/queue';
import { dayKey, startOfLocalDay } from '../stats/dates';
import { dailyGoalDays, getGoalDays, goalMetDayKeys, markGoalDays } from '../stats/goalDays';
import { computeStreak } from '../stats/streak';
import { useApp, useNow } from '../state/AppProvider';
import { daysLeftInWeek, goalActiveOn, goalDoneMs } from '../time/goals';
import { startOfDay, totalsByActivity } from '../time/model';
import { useTime } from '../time/TimeProvider';
import { dailyPlan, type DayPlan, type StepId } from './plan';

const DAY = 24 * 60 * 60 * 1000;

interface Loaded {
  day: string;
  decks: number;
  cardsDue: number;
  cardsNewLeft: number;
  cardsReviewedToday: number;
  firstDeck: string | null;
  activity: number[];
  goalDays: string[];
  kanaPassedToday: boolean;
}

export interface Today {
  plan: DayPlan;
  now: number;
  /** Days in a row with at least one goal reached. */
  streak: { days: number; goalMetToday: boolean };
  /** Every study timestamp from the last ~13 months (grammar, flashcards, tracked time). */
  activity: number[];
  grammarDue: number;
  learnedToday: number;
  cardsDue: number;
  /** New flashcards not seen yet, past today's limits. */
  cardsNewLeft: number;
  cardsReviewedToday: number;
  grammarReviewedToday: number;
  timeTodayMs: number;
  firstDeck: string | null;
  /** Top-level flashcard decks. */
  decks: number;
  loaded: boolean;
  /** Open a step. `replace` swaps the current study screen instead of stacking another. */
  goTo: (step: StepId, how?: 'push' | 'replace') => void;
}

/**
 * The day at a glance, shared by Today, Progress and the end of every study session:
 * what's due across grammar and flashcards, time tracked, the streak and the plan.
 */
export function useToday(): Today {
  const db = useSQLiteContext();
  const { cards, settings } = useApp();
  const { entries, running, activityById } = useTime();
  const now = useNow(running ? 1000 : 30_000);
  const today = dayKey(now);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const { ankiNewPerDay, ankiMaxReviewsPerDay } = settings;
  const ankiVersion = useAnkiVersion();

  // Reload whenever the screen comes into focus, or progress changes while it's open.
  const load = useCallback(async () => {
    const t = Date.now();
    const [anki, activity, goalDays, kana] = await Promise.all([
      ankiToday(db, t, { newPerDay: ankiNewPerDay, reviewsPerDay: ankiMaxReviewsPerDay }),
      getActivityTimes(db, t - 400 * DAY),
      getGoalDays(db, t - 400 * DAY),
      passedKanaLessons(db),
    ]);
    const kanaPassedToday = [...kana.values()].some((at) => at >= startOfLocalDay(t));
    setLoaded({ day: dayKey(t), decks: anki.decks, cardsDue: anki.due, cardsNewLeft: anki.newLeft, cardsReviewedToday: anki.reviewed, firstDeck: anki.firstDeck, activity, goalDays, kanaPassedToday });
    // `cards`, `entries`, `ankiVersion` and `today` are deliberate triggers: progress or decks change, or the 4 AM day rollover.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, ankiNewPerDay, ankiMaxReviewsPerDay, cards, entries, ankiVersion, today]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const learnedIds = new Set(cards.map((c) => c.grammar_id));
  const unlearned = curriculum.filter((p) => !learnedIds.has(p.id));
  const learnedToday = lessonsLearnedToday(
    cards.map((c) => c.learned_at),
    now,
  );
  const grammar = todaysReviews(cards, now, { maxPerDay: settings.grammarMaxReviewsPerDay });
  const grammarDue = grammar.queue.length;
  const timeTodayMs = [...totalsByActivity(entries, startOfDay(now), startOfDay(now) + 2 * DAY, now).values()].reduce((a, b) => a + b, 0);
  const l = loaded ?? { day: '', decks: 0, cardsDue: 0, cardsNewLeft: 0, cardsReviewedToday: 0, firstDeck: null, activity: [], goalDays: [], kanaPassedToday: false };

  const plan = dailyPlan({
    newGoal: settings.dailyNewGrammar,
    learnedToday,
    unlearned: unlearned.length,
    nextTitles: unlearned.slice(0, settings.dailyNewGrammar).map((p) => p.title),
    grammarCards: cards.length,
    grammarDue,
    grammarReviewedToday: grammar.done,
    decks: l.decks,
    cardsDue: l.cardsDue,
    cardsReviewedToday: l.cardsReviewedToday,
    // Goals for a hidden or deleted activity are left out until it's back, and so are
    // goals for other days of the week.
    kanaPassedToday: l.day === today && l.kanaPassedToday,
    timeGoals: settings.timeGoals.flatMap((g) => {
      const activity = g.activityId === null ? null : activityById.get(g.activityId);
      if (activity === undefined || activity?.archived || !goalActiveOn(g, now)) return [];
      return [{ id: g.id, activity: activity?.name ?? null, period: g.period, goalMs: g.minutes * 60 * 1000, doneMs: goalDoneMs(g, entries, now), daysLeft: daysLeftInWeek(now) }];
    }),
  });

  // Save goal days as they happen: today's once any task is done. Recent days on which a daily
  // time goal that applied that day was met by time logged afterwards count too (goals for a
  // hidden or deleted activity are left out, as in the plan).
  const dayGoals = settings.timeGoals.filter((g) => {
    if (g.activityId === null) return true;
    const activity = activityById.get(g.activityId);
    return activity !== undefined && !activity.archived;
  });
  const reached = [...dailyGoalDays(entries, dayGoals, now), ...goalMetDayKeys(loaded?.day ?? null, now, plan.goalMet)];
  const missing = reached.filter((d) => !l.goalDays.includes(d));
  const missingKey = missing.join(',');
  useEffect(() => {
    if (!loaded || !missingKey) return;
    markGoalDays(db, missingKey.split(',')).then(load, (e) => console.warn('Could not save goal day', e));
  }, [db, loaded, missingKey, load]);

  const goTo = useCallback((step: StepId, how: 'push' | 'replace' = 'push') => {
    const open = (href: Parameters<typeof router.push>[0]) => (how === 'replace' ? router.replace(href) : router.push(href));
    if (step === 'learn') open('/lessons');
    else if (step === 'review') open('/review');
    // Flashcards: every due card, across the decks.
    else if (step === 'cards') open({ pathname: '/anki/[deck]', params: { deck: ALL_DECKS } });
    else open('/timer');
  }, []);

  return {
    plan,
    now,
    streak: computeStreak([...l.goalDays, ...missing], now),
    activity: l.activity,
    grammarDue,
    learnedToday,
    cardsDue: l.cardsDue,
    cardsNewLeft: l.cardsNewLeft,
    cardsReviewedToday: l.cardsReviewedToday,
    grammarReviewedToday: grammar.done,
    timeTodayMs,
    firstDeck: l.firstDeck,
    decks: l.decks,
    loaded: loaded !== null,
    goTo,
  };
}
